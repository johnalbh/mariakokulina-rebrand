// Textos de las páginas para el modo edición de la web (?editar). Requiere el token de /api/admin/login.
//   GET  ?files=home,testimonials,cities/malaga → última versión guardada de esos archivos de content/
//   POST { changes: [{ file, path, lang, value, base }], force? } → guarda (un commit en producción)
//        409 { conflicts } si alguien cambió esos textos (p. ej. en Keystatic) desde que Maria los abrió.
import type { APIRoute } from 'astro';
import { verify, bearer } from '../../../lib/albums/auth';
import { CONTENT_FILE, BadRequest, parseChanges } from '../../../lib/cms/edit';
import { contentBackend, readContent, saveContent, GitHubError, Unavailable } from '../../../lib/cms/content-store';
import { json } from '../../../lib/http';

export const prerender = false;

const NO_STORE = { 'Cache-Control': 'private, no-store' };

const fail = (e: unknown) => {
  if (e instanceof BadRequest) return json({ error: e.message, change: e.change ?? null }, 400, NO_STORE);
  if (e instanceof Unavailable) return json({ error: e.message }, 503, NO_STORE);
  if (e instanceof GitHubError) {
    console.error('[content]', e.message);
    return json({ error: `GitHub no aceptó el guardado (${e.status}). Avisa a John; tus cambios siguen aquí.` }, 502, NO_STORE);
  }
  console.error('[content]', e);
  return json({ error: 'No se pudo guardar. Inténtalo de nuevo en un momento.' }, 500, NO_STORE);
};

export const GET: APIRoute = async ({ request, url }) => {
  if (!verify(bearer(request))) return json({ error: 'No autorizado' }, 401, NO_STORE);
  const files = [...new Set((url.searchParams.get('files') ?? '').split(',').filter(Boolean))];
  if (!files.length || files.length > 20 || !files.every((f) => CONTENT_FILE.test(f))) return json({ error: 'Archivos no válidos' }, 400, NO_STORE);
  try {
    return json({ backend: contentBackend(), files: await readContent(files) }, 200, NO_STORE);
  } catch (e) {
    return fail(e);
  }
};

export const POST: APIRoute = async ({ request }) => {
  if (!verify(bearer(request))) return json({ error: 'No autorizado' }, 401, NO_STORE);
  const body = (await request.json().catch(() => null)) as { changes?: unknown; force?: unknown } | null;
  try {
    const result = await saveContent(parseChanges(body?.changes), body?.force === true);
    if (result.conflicts.length) return json({ error: 'conflict', conflicts: result.conflicts }, 409, NO_STORE);
    return json({ ok: true, changed: result.changed, backend: contentBackend(), commit: result.commit ?? null }, 200, NO_STORE);
  } catch (e) {
    return fail(e);
  }
};
