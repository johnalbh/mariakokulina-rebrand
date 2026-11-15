// src/pages/api/admin/content.ts: leer y guardar textos del modo edición (token de /admin, códigos de error).
// Con el almacén real: disco en una carpeta temporal, GitHub simulado con fetch y solo lectura sin token.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { APIContext } from 'astro';
import yaml from 'js-yaml';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GET, POST } from '../../../src/pages/api/admin/content';
import { login } from '../../../src/lib/albums/auth';
import { MAX_FILES } from '../../../src/lib/cms/edit';

const HOME = { hero: { title: { es: 'Título', en: 'Title', uk: 'Заголовок' } } };
const ORIGIN = 'http://localhost';

let root: string;
let token: string;

const ctx = (request: Request) => ({ request, url: new URL(request.url) }) as unknown as APIContext;
const get = (files: string, auth = token) =>
  GET(ctx(new Request(`${ORIGIN}/api/admin/content?files=${files}`, { headers: auth ? { Authorization: `Bearer ${auth}` } : {} })));
const post = (body: unknown, auth = token) =>
  POST(ctx(new Request(`${ORIGIN}/api/admin/content`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })));
const change = (over: Record<string, unknown> = {}) => ({ file: 'home', path: 'hero.title', lang: 'es', value: 'Nuevo', base: 'Título', ...over });
const homeOnDisk = async () => yaml.load(await readFile(join(root, 'content', 'home.yaml'), 'utf8')) as typeof HOME;

beforeEach(async () => {
  vi.stubEnv('ADMIN_PASSWORD', '');
  vi.stubEnv('GITHUB_CONTENT_TOKEN', '');
  vi.stubEnv('GITHUB_CONTENT_REPO', '');
  vi.stubEnv('PUBLIC_KEYSTATIC_GITHUB_REPO', '');
  token = login('admin')!;
  root = await mkdtemp(join(tmpdir(), 'mk-api-'));
  await mkdir(join(root, 'content'), { recursive: true });
  await writeFile(join(root, 'content', 'home.yaml'), yaml.dump(HOME));
  // El almacén local escribe en <cwd>/content: aquí, la carpeta temporal (nunca el content/ real).
  vi.spyOn(process, 'cwd').mockReturnValue(root);
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => rm(root, { recursive: true, force: true }));

describe('autorización', () => {
  it('sin token o con uno falso → 401, sin tocar nada', async () => {
    for (const auth of ['', 'nope', `${Date.now() + 60_000}.firma-falsa`]) {
      expect((await get('home', auth)).status).toBe(401);
      expect((await post({ changes: [change()] }, auth)).status).toBe(401);
    }
    expect((await homeOnDisk()).hero.title.es).toBe('Título');
  });

  it('las respuestas nunca se guardan en caché', async () => {
    for (const res of [await get('home', ''), await get('home'), await post({ changes: [change()] })]) {
      expect(res.headers.get('Cache-Control')).toBe('private, no-store');
      expect(res.headers.get('Content-Type')).toBe('application/json');
    }
  });
});

describe('GET', () => {
  it('devuelve el almacén y los archivos pedidos (sin repetir)', async () => {
    const res = await get('home,home');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ backend: 'local', files: { home: HOME } });
  });

  it('archivos no válidos, ninguno o demasiados → 400', async () => {
    for (const files of ['', '..%2Fsecret', 'albums', 'home,cities%2F..', Array.from({ length: MAX_FILES + 1 }, (_, i) => `cities%2Fc${i}`).join(',')]) {
      const res = await get(files);
      expect(res.status, files).toBe(400);
      expect(await res.json()).toEqual({ error: 'Archivos no válidos' });
    }
  });

  it('un archivo que no existe → 400 con el motivo', async () => {
    const res = await get('cities%2Fatlantis');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'No existe content/cities/atlantis.yaml.', change: null });
  });

  it('si GitHub falla al leer, el mensaje habla de cargar, no de guardar (502)', async () => {
    vi.stubEnv('GITHUB_CONTENT_TOKEN', 'secreto');
    vi.stubEnv('GITHUB_CONTENT_REPO', 'maria/web');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('boom', { status: 500 })));
    const res = await get('home');
    expect(res.status).toBe(502);
    const { error } = await res.json();
    expect(error).toBe('GitHub no respondió bien (500). Inténtalo de nuevo en un momento.');
    expect(error).not.toMatch(/guardado|cambios siguen/);
  });

  it('un fallo inesperado al leer → 500 sin hablar de guardar', async () => {
    await writeFile(join(root, 'content', 'home.yaml'), 'a: [roto');
    const res = await get('home');
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Inténtalo de nuevo en un momento.' });
  });
});

describe('POST', () => {
  it('guarda y responde ok + changed + backend', async () => {
    const res = await post({ changes: [change({ value: 'Nuevo *título*' })] });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, changed: true, backend: 'local', commit: null });
    expect((await homeOnDisk()).hero.title.es).toBe('Nuevo *título*');
  });

  it('sin cambios reales → 200 con changed: false', async () => {
    const res = await post({ changes: [change({ value: 'Título' })] });
    expect(await res.json()).toMatchObject({ ok: true, changed: false });
  });

  it('cuerpo roto o sin cambios → 400', async () => {
    for (const body of ['{no es json', {}, { changes: [] }, { changes: 'x' }]) {
      const res = await post(body);
      expect(res.status).toBe(400);
      expect(await res.json()).toEqual({ error: 'No hay cambios que guardar.', change: null });
    }
  });

  it('un cambio mal formado → 400 sin señalar texto', async () => {
    const res = await post({ changes: [change({ path: '__proto__.polluted' })] });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Ruta no válida.', change: null });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('un texto que no se puede guardar → 400 con `change` para marcarlo', async () => {
    const res = await post({ changes: [change({ value: '   ' })] });
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'El texto en español no puede quedar vacío.', change: { file: 'home', path: 'hero.title', lang: 'es' } });
  });

  it('conflicto → 409 con lo que hay ahora; con force: true se guarda', async () => {
    const res = await post({ changes: [change({ base: 'Lo que vio Maria' })] });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'conflict', conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'Título' }] });
    expect((await homeOnDisk()).hero.title.es).toBe('Título');

    const forced = await post({ changes: [change({ base: 'Lo que vio Maria' })], force: true });
    expect(forced.status).toBe(200);
    expect((await homeOnDisk()).hero.title.es).toBe('Nuevo');
  });

  it('force tiene que ser exactamente true', async () => {
    expect((await post({ changes: [change({ base: 'x' })], force: 'true' })).status).toBe(409);
  });

  it('producción sin GITHUB_CONTENT_TOKEN → 503 (solo lectura)', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('ADMIN_PASSWORD', 'clave-de-produccion');
    const prodToken = login('clave-de-produccion')!;
    const res = await post({ changes: [change()] }, prodToken);
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain('GITHUB_CONTENT_TOKEN');
    const read = await get('home', prodToken);
    expect(await read.json()).toMatchObject({ backend: 'readonly' });
  });

  it('GitHub rechaza el guardado → 502 con un mensaje para Maria', async () => {
    vi.stubEnv('GITHUB_CONTENT_TOKEN', 'secreto');
    vi.stubEnv('GITHUB_CONTENT_REPO', 'maria/web');
    vi.stubGlobal('fetch', vi.fn(async () => new Response('Bad credentials', { status: 401 })));
    const res = await post({ changes: [change()] });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: 'GitHub no aceptó el guardado (401). Avisa a John; tus cambios siguen aquí.' });
  });

  it('con GitHub responde el commit creado', async () => {
    vi.stubEnv('GITHUB_CONTENT_TOKEN', 'secreto');
    vi.stubEnv('GITHUB_CONTENT_REPO', 'maria/web');
    const replies: Record<string, () => Response> = {
      'GET /git/ref/heads/master': () => Response.json({ object: { sha: 'c0' } }),
      'GET /git/commits/c0': () => Response.json({ tree: { sha: 't0' } }),
      'GET /contents/content/home.yaml': () => new Response(yaml.dump(HOME)),
      'POST /git/trees': () => Response.json({ sha: 't1' }),
      'POST /git/commits': () => Response.json({ sha: 'c1' }),
      'PATCH /git/refs/heads/master': () => Response.json({}),
    };
    vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
      const path = new URL(input).pathname.replace('/repos/maria/web', '');
      return replies[`${init?.method ?? 'GET'} ${path}`]();
    }));
    const res = await post({ changes: [change()] });
    expect(await res.json()).toEqual({ ok: true, changed: true, backend: 'github', commit: 'c1' });
  });
});
