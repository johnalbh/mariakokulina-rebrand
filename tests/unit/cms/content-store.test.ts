// src/lib/cms/content-store.ts: dónde lee y guarda el modo edición (disco en desarrollo, GitHub en producción,
// solo lectura sin token). Todo hermético: el disco es una carpeta temporal y GitHub, un fetch simulado.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import yaml from 'js-yaml';
import { mkdtemp, mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  GitHubError, Unavailable, contentBackend, githubStore, localStore, readContent, saveContent,
} from '../../../src/lib/cms/content-store';
import { BadRequest, type TextChange } from '../../../src/lib/cms/edit';
import { bundledContent } from '../../../src/lib/cms';

const HOME = {
  hero: { title: { es: 'Título', en: 'Title', uk: 'Заголовок' } },
  faq: { items: [{ q: { es: 'P1', en: 'Q1', uk: '' } }] },
};
const MALAGA = { name: 'Málaga', inCity: { es: 'en Málaga', en: 'in Málaga', uk: 'у Малазі' } };

const change = (over: Partial<TextChange> = {}): TextChange => ({ file: 'home', path: 'hero.title', lang: 'es', value: 'Nuevo', base: 'Título', ...over });

/** Sin variables de GitHub (el entorno de quien ejecuta los tests no debe colarse). */
const noGitHub = () => {
  vi.stubEnv('GITHUB_CONTENT_TOKEN', '');
  vi.stubEnv('GITHUB_CONTENT_REPO', '');
  vi.stubEnv('PUBLIC_KEYSTATIC_GITHUB_REPO', '');
  vi.stubEnv('PUBLIC_KEYSTATIC_BRANCH', '');
};

beforeEach(noGitHub);

// ── Disco ────────────────────────────────────────────────────────────────────

describe('localStore (disco)', () => {
  let root: string;
  const file = (name: string) => join(root, 'content', `${name}.yaml`);
  const readYaml = async (name: string) => yaml.load(await readFile(file(name), 'utf8'));

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'mk-content-'));
    await mkdir(join(root, 'content', 'cities'), { recursive: true });
    await writeFile(file('home'), yaml.dump(HOME));
    await writeFile(file('cities/malaga'), yaml.dump(MALAGA));
  });
  afterEach(() => rm(root, { recursive: true, force: true }));

  it('lee el YAML de <root>/content', async () => {
    expect(await localStore(root).read('cities/malaga')).toEqual(MALAGA);
  });

  it('un archivo que no existe es un error de la petición (400), no del servidor', async () => {
    await expect(localStore(root).read('cities/atlantis')).rejects.toThrow(new BadRequest('No existe content/cities/atlantis.yaml.'));
  });

  it('un archivo vacío es un documento vacío', async () => {
    await writeFile(file('seo'), '');
    expect(await localStore(root).read('seo')).toEqual({});
  });

  it('guarda en el formato de Keystatic (js-yaml por defecto)', async () => {
    const r = await localStore(root).save([change({ value: 'Nuevo *título*' })], false);
    expect(r).toEqual({ conflicts: [], changed: true });
    const expected = structuredClone(HOME);
    expected.hero.title.es = 'Nuevo *título*';
    expect(await readFile(file('home'), 'utf8')).toBe(yaml.dump(expected));
  });

  it('varios archivos en un guardado', async () => {
    const r = await localStore(root).save([change(), change({ file: 'cities/malaga', path: 'inCity', lang: 'uk', value: 'в Малазі', base: 'у Малазі' })], false);
    expect(r.changed).toBe(true);
    expect((await readYaml('home') as typeof HOME).hero.title.es).toBe('Nuevo');
    expect((await readYaml('cities/malaga') as typeof MALAGA).inCity.uk).toBe('в Малазі');
  });

  it('con un conflicto en cualquier archivo no escribe nada', async () => {
    const before = await stat(file('home'));
    const r = await localStore(root).save([change(), change({ file: 'cities/malaga', path: 'inCity', value: 'x', base: 'otra cosa' })], false);
    expect(r).toEqual({ changed: false, conflicts: [{ file: 'cities/malaga', path: 'inCity', lang: 'es', current: 'en Málaga' }] });
    expect(await readYaml('home')).toEqual(HOME);
    expect((await stat(file('home'))).mtimeMs).toBe(before.mtimeMs);
  });

  it('force guarda aunque haya conflicto', async () => {
    const r = await localStore(root).save([change({ base: 'otra cosa' })], true);
    expect(r).toEqual({ conflicts: [], changed: true });
    expect((await readYaml('home') as typeof HOME).hero.title.es).toBe('Nuevo');
  });

  it('si nada cambia, no escribe y dice changed: false', async () => {
    const before = await readFile(file('home'), 'utf8');
    await writeFile(file('home'), before);
    const { mtimeMs } = await stat(file('home'));
    expect(await localStore(root).save([change({ value: 'Título' })], false)).toEqual({ conflicts: [], changed: false });
    expect((await stat(file('home'))).mtimeMs).toBe(mtimeMs);
  });

  it('un texto que no existe o un archivo que falta → BadRequest y nada escrito', async () => {
    await expect(localStore(root).save([change(), change({ path: 'hero.nope' })], false)).rejects.toThrow(BadRequest);
    await expect(localStore(root).save([change(), change({ file: 'cities/atlantis' })], false)).rejects.toThrow('No existe content/cities/atlantis.yaml.');
    expect(await readYaml('home')).toEqual(HOME);
  });

  it('readContent/saveContent usan el disco del proyecto en desarrollo', async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(root);
    expect(contentBackend()).toBe('local');
    expect(await readContent(['home', 'cities/malaga'])).toEqual({ home: HOME, 'cities/malaga': MALAGA });
    expect(await saveContent([change()])).toEqual({ conflicts: [], changed: true });
    expect((await readYaml('home') as typeof HOME).hero.title.es).toBe('Nuevo');
  });
});

// ── GitHub ───────────────────────────────────────────────────────────────────

interface Call { method: string; path: string; body?: Record<string, unknown>; headers: Record<string, string> }

/**
 * Un GitHub mínimo: commits con sus archivos, una rama y la Git Data API. `onPatch` decide la respuesta al
 * mover la rama (p. ej. 422 si «alguien guardó antes»).
 */
function fakeGitHub(files: Record<string, unknown>) {
  const commits = new Map<string, Record<string, string>>([['c0', Object.fromEntries(Object.entries(files).map(([f, d]) => [f, yaml.dump(d)]))]]);
  const trees = new Map<string, Record<string, string>>();
  const gh = {
    head: 'c0',
    calls: [] as Call[],
    onPatch: (_sha: string): number => 200,
    /** Otro commit en la rama (p. ej. un guardado de Keystatic). */
    push(changeFiles: (files: Record<string, string>) => void) {
      const next = { ...commits.get(gh.head)! };
      changeFiles(next);
      const sha = `k${commits.size}`;
      commits.set(sha, next);
      gh.head = sha;
    },
    fileAt: (sha: string, path: string) => commits.get(sha)?.[path],
  };
  let n = 0;
  const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

  const fetchMock = vi.fn(async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const prefix = '/repos/maria/web';
    expect(url.pathname.startsWith(prefix)).toBe(true);
    const path = url.pathname.slice(prefix.length);
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    gh.calls.push({ method, path: path + url.search, body, headers: init.headers as Record<string, string> });

    if (method === 'GET' && path === '/git/ref/heads/master') return reply({ object: { sha: gh.head } });
    if (method === 'GET' && path.startsWith('/git/commits/')) return reply({ sha: path.split('/').pop(), tree: { sha: `tree-${path.split('/').pop()}` } });
    if (method === 'GET' && path.startsWith('/contents/')) {
      const ref = url.searchParams.get('ref')!;
      const content = commits.get(ref === 'master' ? gh.head : ref)?.[decodeURIComponent(path.slice('/contents/'.length))];
      return content === undefined ? reply({ message: 'Not Found' }, 404) : new Response(content);
    }
    if (method === 'POST' && path === '/git/trees') {
      const base = commits.get(String(body.base_tree).replace('tree-', ''))!;
      const sha = `tree${++n}`;
      trees.set(sha, { ...base, ...Object.fromEntries(body.tree.map((e: { path: string; content: string }) => [e.path, e.content])) });
      return reply({ sha }, 201);
    }
    if (method === 'POST' && path === '/git/commits') {
      const sha = `c${++n}`;
      commits.set(sha, trees.get(body.tree)!);
      return reply({ sha }, 201);
    }
    if (method === 'PATCH' && path === '/git/refs/heads/master') {
      const status = gh.onPatch(body.sha);
      if (status !== 200) return reply({ message: 'Update is not a fast forward' }, status);
      gh.head = body.sha;
      return reply({ object: { sha: body.sha } });
    }
    return reply({ message: 'unexpected' }, 500);
  });
  vi.stubGlobal('fetch', fetchMock);
  return gh;
}

const store = () => githubStore({ token: 'secreto', repo: 'maria/web', branch: 'master' });
const writes = (gh: ReturnType<typeof fakeGitHub>) => gh.calls.filter((c) => c.method !== 'GET');

describe('githubStore (producción)', () => {
  it('lee de la rama con el token y el formato «raw»', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    expect(await store().read('home')).toEqual(HOME);
    const [call] = gh.calls;
    expect(call.path).toBe('/contents/content/home.yaml?ref=master');
    expect(call.headers).toMatchObject({ Authorization: 'Bearer secreto', Accept: 'application/vnd.github.raw+json', 'X-GitHub-Api-Version': '2022-11-28' });
  });

  it('404 de un archivo → BadRequest (400)', async () => {
    fakeGitHub({});
    await expect(store().read('cities/atlantis')).rejects.toThrow(new BadRequest('No existe content/cities/atlantis.yaml.'));
  });

  it('guarda con un commit: rama → commit → archivos en ESE commit → árbol sobre su árbol → commit → mover rama sin forzar', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    const r = await store().save([change({ value: 'Nuevo *título*' })], false);

    expect(gh.calls.map((c) => `${c.method} ${c.path}`)).toEqual([
      'GET /git/ref/heads/master',
      'GET /git/commits/c0',
      'GET /contents/content/home.yaml?ref=c0',
      'POST /git/trees',
      'POST /git/commits',
      'PATCH /git/refs/heads/master',
    ]);
    const [tree, commit, patch] = writes(gh);
    const expected = structuredClone(HOME);
    expected.hero.title.es = 'Nuevo *título*';
    expect(tree.body).toEqual({ base_tree: 'tree-c0', tree: [{ path: 'content/home.yaml', mode: '100644', type: 'blob', content: yaml.dump(expected) }] });
    expect(tree.headers['Content-Type']).toBe('application/json');
    expect(commit.body).toEqual({ message: '✏️ content: textos editados desde la web (home)', tree: 'tree1', parents: ['c0'] });
    expect(patch.body).toEqual({ sha: 'c2', force: false });
    expect(r).toEqual({ conflicts: [], changed: true, commit: 'c2' });
    expect(gh.head).toBe('c2');
  });

  it('varios archivos → un solo árbol y un solo commit', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME, 'content/cities/malaga.yaml': MALAGA });
    await store().save([change(), change({ file: 'cities/malaga', path: 'inCity', lang: 'en', value: 'in Malaga', base: 'in Málaga' })], false);
    const posts = gh.calls.filter((c) => c.method === 'POST');
    expect(posts.map((c) => c.path)).toEqual(['/git/trees', '/git/commits']);
    expect((posts[0].body!.tree as { path: string }[]).map((e) => e.path)).toEqual(['content/home.yaml', 'content/cities/malaga.yaml']);
    expect(posts[1].body!.message).toBe('✏️ content: textos editados desde la web (home, cities/malaga)');
    expect(yaml.load(gh.fileAt(gh.head, 'content/cities/malaga.yaml')!)).toEqual({ ...MALAGA, inCity: { ...MALAGA.inCity, en: 'in Malaga' } });
  });

  it('solo sube los archivos que cambian', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME, 'content/cities/malaga.yaml': MALAGA });
    await store().save([change(), change({ file: 'cities/malaga', path: 'inCity', value: 'en Málaga', base: 'en Málaga' })], false);
    expect((writes(gh)[0].body!.tree as { path: string }[]).map((e) => e.path)).toEqual(['content/home.yaml']);
  });

  it('conflicto → no escribe nada en GitHub', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    const r = await store().save([change({ base: 'Lo que vio Maria' })], false);
    expect(r).toEqual({ changed: false, conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'Título' }] });
    expect(writes(gh)).toEqual([]);
  });

  it('sin cambios reales → changed: false y ningún commit', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    expect(await store().save([change({ value: 'Título' })], false)).toEqual({ conflicts: [], changed: false });
    expect(writes(gh)).toEqual([]);
  });

  it('si la rama avanzó (422) vuelve a leer y aplica sobre lo nuevo, una vez', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    let patches = 0;
    let keystaticCommit = '';
    gh.onPatch = () => {
      if (++patches > 1) return 200;
      // Mientras tanto Keystatic guardó otro texto del mismo archivo.
      gh.push((f) => { f['content/home.yaml'] = yaml.dump({ ...HOME, faq: { items: [{ q: { es: 'P1 de Keystatic', en: 'Q1', uk: '' } }] } }); });
      keystaticCommit = gh.head;
      return 422;
    };
    const r = await store().save([change()], false);
    expect(r.changed).toBe(true);
    expect(gh.calls.filter((c) => c.path === '/git/ref/heads/master')).toHaveLength(2);
    const saved = yaml.load(gh.fileAt(gh.head, 'content/home.yaml')!) as typeof HOME;
    expect(saved.hero.title.es).toBe('Nuevo');
    expect(saved.faq.items[0].q.es).toBe('P1 de Keystatic');
    expect(writes(gh).filter((c) => c.path === '/git/commits').at(-1)!.body!.parents).toEqual([keystaticCommit]);
  });

  it('si en el reintento el mismo texto cambió, devuelve el conflicto', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    gh.onPatch = () => {
      gh.push((f) => { f['content/home.yaml'] = yaml.dump({ ...HOME, hero: { title: { ...HOME.hero.title, es: 'De Keystatic' } } }); });
      return 422;
    };
    expect(await store().save([change()], false)).toEqual({ changed: false, conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'De Keystatic' }] });
  });

  it('422 dos veces seguidas → GitHubError (no reintenta sin fin)', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    gh.onPatch = () => 422;
    const error = await store().save([change()], false).catch((e) => e);
    expect(error).toBeInstanceOf(GitHubError);
    expect(error.status).toBe(422);
    expect(gh.calls.filter((c) => c.method === 'PATCH')).toHaveLength(2);
  });

  it('otros fallos al mover la rama no se reintentan', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    gh.onPatch = () => 500;
    await expect(store().save([change()], false)).rejects.toMatchObject({ status: 500 });
    expect(gh.calls.filter((c) => c.method === 'PATCH')).toHaveLength(1);
  });

  it('un 422 al crear el árbol no es «la rama avanzó»: falla sin reintentar', async () => {
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    const realFetch = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation(async (input, init) =>
      init?.method === 'POST' && String(input).endsWith('/git/trees') ? new Response('{"message":"bad tree"}', { status: 422 }) : realFetch(input as string, init));
    await expect(store().save([change()], false)).rejects.toMatchObject({ status: 422 });
    expect(gh.calls.filter((c) => c.path === '/git/ref/heads/master')).toHaveLength(1);
  });

  it('el mensaje de error de GitHub se recorta a 200 caracteres', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('x'.repeat(500), { status: 401 })));
    const error = (await store().read('home').catch((e: unknown) => e)) as GitHubError;
    expect(error).toBeInstanceOf(GitHubError);
    expect(error.message).toBe(`GitHub 401: ${'x'.repeat(200)}`);
  });

  it('readContent/saveContent usan GitHub con GITHUB_CONTENT_TOKEN + repo (y la rama de Keystatic)', async () => {
    vi.stubEnv('GITHUB_CONTENT_TOKEN', 'secreto');
    vi.stubEnv('PUBLIC_KEYSTATIC_GITHUB_REPO', 'maria/web');
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    expect(contentBackend()).toBe('github');
    expect(await readContent(['home'])).toEqual({ home: HOME });
    expect((await saveContent([change()])).commit).toBe(gh.head);
  });
});

// ── Selección y solo lectura ─────────────────────────────────────────────────

describe('contentBackend() y solo lectura', () => {
  it('github solo con token Y repositorio; GITHUB_CONTENT_REPO manda sobre el de Keystatic', async () => {
    vi.stubEnv('GITHUB_CONTENT_TOKEN', 'secreto');
    expect(contentBackend()).toBe('local');
    vi.stubEnv('GITHUB_CONTENT_REPO', 'maria/web');
    vi.stubEnv('PUBLIC_KEYSTATIC_GITHUB_REPO', 'otro/repo');
    vi.stubEnv('PUBLIC_KEYSTATIC_BRANCH', 'master');
    expect(contentBackend()).toBe('github');
    const gh = fakeGitHub({ 'content/home.yaml': HOME });
    await readContent(['home']);
    expect(gh.calls).toHaveLength(1);
  });

  it('en producción sin token es solo lectura: lee la copia de la web y no guarda (503)', async () => {
    vi.stubEnv('DEV', false);
    expect(contentBackend()).toBe('readonly');
    expect(await readContent(['home', 'cities/malaga'])).toEqual({ home: bundledContent('home'), 'cities/malaga': bundledContent('cities/malaga') });
    await expect(readContent(['cities/atlantis'])).rejects.toThrow(BadRequest);
    await expect(saveContent([change()])).rejects.toThrow(Unavailable);
    await expect(saveContent([change()])).rejects.toThrow('GITHUB_CONTENT_TOKEN');
  });
});
