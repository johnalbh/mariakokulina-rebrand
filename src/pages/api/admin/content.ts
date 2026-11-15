// Textos de las páginas para el modo edición de la web (?editar). Requiere el token de /api/admin/login.
//   GET  ?files=home,testimonials,cities/malaga → última versión guardada de esos archivos de content/
//   POST { changes: [{ file, path, lang, value, base }], force? } → guarda (un commit en producción)
//        409 { conflicts } si alguien cambió esos textos (p. ej. en Keystatic) desde que Maria los abrió.
import type { APIRoute } from 'astro';
import { verify, bearer } from '../../../lib/albums/auth';
import { CONTENT_FILE, MAX_FILES, BadRequest, parseChanges } from '../../../lib/cms/edit';
import { contentBackend, readContent, saveContent, GitHubError, Unavailable } from '../../../lib/cms/content-store';
import { json } from '../../../lib/http';

export const prerender = false;

const NO_STORE = { 'Cache-Control': 'private, no-store' };
const reply = (data: unknown, status = 200) => json(data, status, NO_STORE);

/** Qué se estaba haciendo cuando algo falló: el mensaje para Maria no es el mismo al leer que al guardar. */
type Action = 'read' | 'save';

const MESSAGES: Record<Action, { github: (status: number) => string; unexpected: string }> = {
  read: {
    github: (status) => `GitHub no respondió bien (${status}). Inténtalo de nuevo en un momento.`,
    unexpected: 'Inténtalo de nuevo en un momento.',
  },
  save: {
    github: (status) => `GitHub no aceptó el guardado (${status}). Avisa a John; tus cambios siguen aquí.`,
    unexpected: 'No se pudo guardar. Inténtalo de nuevo en un momento.',
  },
};

function fail(e: unknown, action: Action) {
  if (e instanceof BadRequest) return reply({ error: e.message, change: e.change ?? null }, 400);
  if (e instanceof Unavailable) return reply({ error: e.message }, 503);
  if (e instanceof GitHubError) {
    console.error('[content]', e.message);
    return reply({ error: MESSAGES[action].github(e.status) }, 502);
  }
  console.error('[content]', e);
  return reply({ error: MESSAGES[action].unexpected }, 500);
}

const authorized = (request: Request) => verify(bearer(request));
const unauthorized = () => reply({ error: 'No autorizado' }, 401);

/** ?files=home,cities/malaga → lista sin repetidos, o null si no es válida. */
function requestedFiles(url: URL): string[] | null {
  const files = [...new Set((url.searchParams.get('files') ?? '').split(',').filter(Boolean))];
  return files.length && files.length <= MAX_FILES && files.every((f) => CONTENT_FILE.test(f)) ? files : null;
}

export const GET: APIRoute = async ({ request, url }) => {
  if (!authorized(request)) return unauthorized();
  const files = requestedFiles(url);
  if (!files) return reply({ error: 'Archivos no válidos' }, 400);
  try {
    return reply({ backend: contentBackend(), files: await readContent(files) });
  } catch (e) {
    return fail(e, 'read');
  }
};

export const POST: APIRoute = async ({ request }) => {
  if (!authorized(request)) return unauthorized();
  const body = (await request.json().catch(() => null)) as { changes?: unknown; force?: unknown } | null;
  try {
    const result = await saveContent(parseChanges(body?.changes), body?.force === true);
    if (result.conflicts.length) return reply({ error: 'conflict', conflicts: result.conflicts }, 409);
    return reply({ ok: true, changed: result.changed, backend: contentBackend(), commit: result.commit ?? null });
  } catch (e) {
    return fail(e, 'save');
  }
};
