// Dónde lee y escribe el modo edición de la web (?editar) los archivos content/*.yaml.
//   · github   (producción): API de GitHub con GITHUB_CONTENT_TOKEN. Un «Guardar» = un commit con todos los
//              archivos tocados → Vercel vuelve a publicar en 1–2 min (igual que Keystatic).
//   · local    (`astro dev` sin token): los archivos del disco; Vite recarga la página.
//   · readonly (producción sin token): se puede mirar pero no guardar.
// Se serializa con js-yaml y sus opciones por defecto, exactamente como Keystatic: los dos pueden editar
// los mismos archivos sin pisarse el formato.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { bundledContent } from './index';
import { applyChanges, byFile, BadRequest, type Conflict, type TextChange } from './edit';

export type ContentBackend = 'github' | 'local' | 'readonly';

const token = () => import.meta.env.GITHUB_CONTENT_TOKEN as string | undefined;
const repo = () => (import.meta.env.GITHUB_CONTENT_REPO || import.meta.env.PUBLIC_KEYSTATIC_GITHUB_REPO) as string | undefined;
const branch = () => (import.meta.env.PUBLIC_KEYSTATIC_BRANCH as string | undefined) || 'master';

export const contentBackend = (): ContentBackend => (token() && repo() ? 'github' : import.meta.env.DEV ? 'local' : 'readonly');

/** No se puede guardar (→ 503). */
export class Unavailable extends Error {}

const filePath = (file: string) => `content/${file}.yaml`;
const dump = (doc: unknown) => yaml.dump(doc);

// ── GitHub ───────────────────────────────────────────────────────────────────

/** GitHub rechazó la operación (→ 502 con el motivo). */
export class GitHubError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function gh<X>(path: string, init: RequestInit & { raw?: boolean } = {}): Promise<X> {
  const res = await fetch(`https://api.github.com/repos/${repo()}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token()}`,
      Accept: init.raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'mariakokulina-web',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    if (res.status === 404 && path.startsWith('/contents/')) throw new BadRequest(`No existe ${decodeURIComponent(path.split('?')[0].slice('/contents/'.length))}.`);
    throw new GitHubError(res.status, `GitHub ${res.status}: ${detail.slice(0, 200)}`);
  }
  return (init.raw ? await res.text() : await res.json()) as X;
}

const ghRead = async (file: string, ref: string) =>
  yaml.load(await gh<string>(`/contents/${filePath(file)}?ref=${encodeURIComponent(ref)}`, { raw: true })) ?? {};

/** Un solo commit con todos los archivos (Git Data API). Si la rama avanzó mientras tanto, se reintenta una vez. */
async function ghSave(changes: TextChange[], force: boolean): Promise<SaveResult> {
  const groups = byFile(changes);
  for (let attempt = 1; ; attempt++) {
    const ref = await gh<{ object: { sha: string } }>(`/git/ref/heads/${branch()}`);
    const head = ref.object.sha;
    const commit = await gh<{ tree: { sha: string } }>(`/git/commits/${head}`);

    const docs = await Promise.all([...groups.keys()].map(async (file) => [file, await ghRead(file, head)] as const));
    const result = applyAll(docs, groups, force);
    if (result.conflicts.length || !result.changedFiles.length) return { conflicts: result.conflicts, changed: false };

    const tree = await gh<{ sha: string }>('/git/trees', {
      method: 'POST',
      body: JSON.stringify({
        base_tree: commit.tree.sha,
        tree: result.changedFiles.map(([file, doc]) => ({ path: filePath(file), mode: '100644', type: 'blob', content: dump(doc) })),
      }),
    });
    const names = result.changedFiles.map(([file]) => file).join(', ');
    const next = await gh<{ sha: string }>('/git/commits', {
      method: 'POST',
      body: JSON.stringify({ message: `✏️ content: textos editados desde la web (${names})`, tree: tree.sha, parents: [head] }),
    });
    try {
      await gh(`/git/refs/heads/${branch()}`, { method: 'PATCH', body: JSON.stringify({ sha: next.sha, force: false }) });
      return { conflicts: [], changed: true, commit: next.sha };
    } catch (e) {
      // 422 = la rama avanzó (p. ej. un guardado de Keystatic): se vuelve a leer y a aplicar.
      if (e instanceof GitHubError && e.status === 422 && attempt < 2) continue;
      throw e;
    }
  }
}

// ── Disco (desarrollo) ───────────────────────────────────────────────────────

const localPath = (file: string) => join(process.cwd(), filePath(file));

async function localRead(file: string): Promise<unknown> {
  try {
    return yaml.load(await readFile(localPath(file), 'utf8')) ?? {};
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw new BadRequest(`No existe ${filePath(file)}.`);
    throw e;
  }
}

async function localSave(changes: TextChange[], force: boolean): Promise<SaveResult> {
  const groups = byFile(changes);
  const docs = await Promise.all([...groups.keys()].map(async (file) => [file, await localRead(file)] as const));
  const result = applyAll(docs, groups, force);
  if (result.conflicts.length) return { conflicts: result.conflicts, changed: false };
  await Promise.all(result.changedFiles.map(([file, doc]) => writeFile(localPath(file), dump(doc))));
  return { conflicts: [], changed: result.changedFiles.length > 0 };
}

// ── Común ────────────────────────────────────────────────────────────────────

export interface SaveResult { conflicts: Conflict[]; changed: boolean; commit?: string }

function applyAll(docs: (readonly [string, unknown])[], groups: Map<string, TextChange[]>, force: boolean) {
  const conflicts: Conflict[] = [];
  const changedFiles: [string, unknown][] = [];
  for (const [file, doc] of docs) {
    const r = applyChanges(doc, file, groups.get(file)!, force);
    conflicts.push(...r.conflicts);
    if (r.changed) changedFiles.push([file, doc]);
  }
  // Con un conflicto en cualquier archivo no se guarda nada: Maria decide primero.
  return { conflicts, changedFiles: conflicts.length ? [] : changedFiles };
}

/** Última versión guardada de cada archivo (en producción, la de GitHub: incluye lo que aún se está publicando). */
export async function readContent(files: string[]): Promise<Record<string, unknown>> {
  const backend = contentBackend();
  const read = (file: string) => {
    if (backend === 'github') return ghRead(file, branch());
    if (backend === 'local') return localRead(file);
    const doc = bundledContent(file);
    if (doc === undefined) throw new BadRequest(`No existe ${filePath(file)}.`);
    return doc;
  };
  return Object.fromEntries(await Promise.all(files.map(async (f) => [f, await read(f)] as const)));
}

export async function saveContent(changes: TextChange[], force = false): Promise<SaveResult> {
  const backend = contentBackend();
  if (backend === 'github') return ghSave(changes, force);
  if (backend === 'local') return localSave(changes, force);
  throw new Unavailable('Falta configurar GITHUB_CONTENT_TOKEN en Vercel: por ahora los textos solo se pueden cambiar en Keystatic.');
}
