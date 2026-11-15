// Dónde lee y escribe el modo edición de la web (?editar) los archivos content/*.yaml.
//   · github   (producción): API de GitHub con GITHUB_CONTENT_TOKEN. Un «Guardar» = un commit con todos los
//              archivos tocados → Vercel vuelve a publicar en 1–2 min (igual que Keystatic).
//   · local    (`astro dev` sin token): los archivos del disco; Vite recarga la página.
//   · readonly (producción sin token): se puede mirar (la copia que va dentro de la web) pero no guardar.
// Se serializa con js-yaml y sus opciones por defecto, exactamente como Keystatic: los dos pueden editar
// los mismos archivos sin pisarse el formato.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import yaml from 'js-yaml';
import { bundledContent } from './index';
import { applyChanges, byFile, BadRequest, type Conflict, type TextChange } from './edit';

export type ContentBackend = 'github' | 'local' | 'readonly';

export interface SaveResult { conflicts: Conflict[]; changed: boolean; commit?: string }

/** Un almacén de content/*.yaml: leer un archivo y guardar un lote de cambios (todo o nada). */
export interface ContentStore {
  read(file: string): Promise<unknown>;
  save(changes: TextChange[], force: boolean): Promise<SaveResult>;
}

/** No se puede guardar (→ 503). */
export class Unavailable extends Error {}

/** GitHub rechazó la operación (→ 502 con el motivo). */
export class GitHubError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

const UNAVAILABLE = 'Falta configurar GITHUB_CONTENT_TOKEN en Vercel: por ahora los textos solo se pueden cambiar en Keystatic.';

// ── Configuración (variables de entorno) ─────────────────────────────────────

export interface GitHubConfig { token: string; repo: string; branch: string }

function githubConfig(): GitHubConfig | null {
  const token = import.meta.env.GITHUB_CONTENT_TOKEN as string | undefined;
  const repo = (import.meta.env.GITHUB_CONTENT_REPO || import.meta.env.PUBLIC_KEYSTATIC_GITHUB_REPO) as string | undefined;
  const branch = (import.meta.env.PUBLIC_KEYSTATIC_BRANCH as string | undefined) || 'master';
  return token && repo ? { token, repo, branch } : null;
}

export const contentBackend = (): ContentBackend => (githubConfig() ? 'github' : import.meta.env.DEV ? 'local' : 'readonly');

// ── Común ────────────────────────────────────────────────────────────────────

const filePath = (file: string) => `content/${file}.yaml`;
const dump = (doc: unknown) => yaml.dump(doc);
const parseYaml = (raw: string): unknown => yaml.load(raw) ?? {};
const missing = (file: string) => new BadRequest(`No existe ${filePath(file)}.`);

type Doc = readonly [file: string, doc: unknown];

/** Lee a la vez todos los archivos de los cambios. */
const readAll = (groups: Map<string, TextChange[]>, read: (file: string) => Promise<unknown>): Promise<Doc[]> =>
  Promise.all([...groups.keys()].map(async (file) => [file, await read(file)] as const));

/** Aplica cada grupo sobre su documento. Con un conflicto en cualquier archivo no se guarda nada: Maria decide primero. */
function applyAll(docs: Doc[], groups: Map<string, TextChange[]>, force: boolean): { conflicts: Conflict[]; changedFiles: Doc[] } {
  const conflicts: Conflict[] = [];
  const changedFiles: Doc[] = [];
  for (const [file, doc] of docs) {
    const r = applyChanges(doc, file, groups.get(file) ?? [], force);
    conflicts.push(...r.conflicts);
    if (r.changed) changedFiles.push([file, doc]);
  }
  return { conflicts, changedFiles: conflicts.length ? [] : changedFiles };
}

// ── GitHub ───────────────────────────────────────────────────────────────────

const GITHUB_API = 'https://api.github.com/repos/';
/** Intentos de commit: si la rama avanza mientras se prepara (422), se vuelve a leer y a aplicar una vez. */
const MAX_ATTEMPTS = 2;

/** La rama avanzó mientras se preparaba el commit (p. ej. un guardado de Keystatic): se puede reintentar. */
class BranchMoved extends GitHubError {}

interface RequestOptions { method?: 'GET' | 'POST' | 'PATCH'; body?: unknown; raw?: boolean }

const commitMessage = (files: Doc[]) => `✏️ content: textos editados desde la web (${files.map(([file]) => file).join(', ')})`;

/** Git Data API: un solo commit con todos los archivos tocados. */
export function githubStore({ token, repo, branch }: GitHubConfig): ContentStore {
  async function request<X>(path: string, { method = 'GET', body, raw = false }: RequestOptions = {}): Promise<X> {
    const res = await fetch(`${GITHUB_API}${repo}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'mariakokulina-web',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new GitHubError(res.status, `GitHub ${res.status}: ${detail.slice(0, 200)}`);
    }
    return (raw ? await res.text() : await res.json()) as X;
  }

  async function read(file: string, ref = branch): Promise<unknown> {
    try {
      return parseYaml(await request<string>(`/contents/${filePath(file)}?ref=${encodeURIComponent(ref)}`, { raw: true }));
    } catch (e) {
      if (e instanceof GitHubError && e.status === 404) throw missing(file);
      throw e;
    }
  }

  async function commit(groups: Map<string, TextChange[]>, force: boolean): Promise<SaveResult> {
    const head = (await request<{ object: { sha: string } }>(`/git/ref/heads/${branch}`)).object.sha;
    const parent = await request<{ tree: { sha: string } }>(`/git/commits/${head}`);
    // Se lee en el commit exacto sobre el que se va a escribir: lo que se compara es lo que se reemplaza.
    const { conflicts, changedFiles } = applyAll(await readAll(groups, (file) => read(file, head)), groups, force);
    if (conflicts.length || !changedFiles.length) return { conflicts, changed: false };

    const tree = await request<{ sha: string }>('/git/trees', {
      method: 'POST',
      body: {
        base_tree: parent.tree.sha,
        tree: changedFiles.map(([file, doc]) => ({ path: filePath(file), mode: '100644', type: 'blob', content: dump(doc) })),
      },
    });
    const next = await request<{ sha: string }>('/git/commits', {
      method: 'POST',
      body: { message: commitMessage(changedFiles), tree: tree.sha, parents: [head] },
    });
    try {
      await request(`/git/refs/heads/${branch}`, { method: 'PATCH', body: { sha: next.sha, force: false } });
    } catch (e) {
      if (e instanceof GitHubError && e.status === 422) throw new BranchMoved(e.status, e.message);
      throw e;
    }
    return { conflicts: [], changed: true, commit: next.sha };
  }

  return {
    read: (file) => read(file),
    async save(changes, force) {
      const groups = byFile(changes);
      for (let attempt = 1; ; attempt++) {
        try {
          return await commit(groups, force);
        } catch (e) {
          if (e instanceof BranchMoved && attempt < MAX_ATTEMPTS) continue;
          throw e;
        }
      }
    },
  };
}

// ── Disco (desarrollo) ───────────────────────────────────────────────────────

/** Los archivos de `<root>/content/` (por defecto, los del proyecto). */
export function localStore(root = process.cwd()): ContentStore {
  const pathOf = (file: string) => join(root, filePath(file));

  async function read(file: string): Promise<unknown> {
    try {
      return parseYaml(await readFile(pathOf(file), 'utf8'));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') throw missing(file);
      throw e;
    }
  }

  return {
    read,
    async save(changes, force) {
      const groups = byFile(changes);
      const { conflicts, changedFiles } = applyAll(await readAll(groups, read), groups, force);
      if (conflicts.length) return { conflicts, changed: false };
      await Promise.all(changedFiles.map(([file, doc]) => writeFile(pathOf(file), dump(doc))));
      return { conflicts: [], changed: changedFiles.length > 0 };
    },
  };
}

// ── Solo lectura (producción sin token) ──────────────────────────────────────

const readonlyStore: ContentStore = {
  async read(file) {
    const doc = bundledContent(file);
    if (doc === undefined) throw missing(file);
    return doc;
  },
  async save() {
    throw new Unavailable(UNAVAILABLE);
  },
};

// ── Uso ──────────────────────────────────────────────────────────────────────

/** El almacén según la configuración actual. */
export function contentStore(): ContentStore {
  const github = githubConfig();
  if (github) return githubStore(github);
  return import.meta.env.DEV ? localStore() : readonlyStore;
}

/** Última versión guardada de cada archivo (en producción, la de GitHub: incluye lo que aún se está publicando). */
export async function readContent(files: string[]): Promise<Record<string, unknown>> {
  const store = contentStore();
  return Object.fromEntries(await Promise.all(files.map(async (file) => [file, await store.read(file)] as const)));
}

export const saveContent = (changes: TextChange[], force = false): Promise<SaveResult> => contentStore().save(changes, force);
