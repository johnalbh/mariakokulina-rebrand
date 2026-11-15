// Rutas /api/admin/* del panel con el almacén y el informe SEO simulados (sharp de verdad en la subida).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import sharp from 'sharp';
import { album, photo } from '../albums/fixtures';

const store = vi.hoisted(() => ({
  listAlbums: vi.fn(), saveAlbum: vi.fn(), deleteAlbum: vi.fn(), removePhotoFiles: vi.fn(), storePhoto: vi.fn(),
  canWrite: vi.fn(() => true), backend: vi.fn(() => 'local'),
}));
vi.mock('../../../src/lib/albums/store', () => store);
const seo = vi.hoisted(() => ({ buildSeoReport: vi.fn() }));
vi.mock('../../../src/lib/seo/report', () => seo);

import { login } from '../../../src/lib/albums/auth';
import * as albumsRoute from '../../../src/pages/api/admin/albums';
import * as loginRoute from '../../../src/pages/api/admin/login';
import * as uploadRoute from '../../../src/pages/api/admin/upload';
import * as seoRoute from '../../../src/pages/api/admin/seo';

const ctx = (request: Request) => ({ request, url: new URL(request.url), params: {} }) as never;
const req = (path: string, init: RequestInit & { auth?: boolean } = {}) => {
  const { auth = true, ...rest } = init;
  const headers = new Headers(rest.headers);
  if (auth) headers.set('authorization', `Bearer ${login('admin')}`);
  return ctx(new Request(`http://x${path}`, { ...rest, headers }));
};
const postAlbum = (body: unknown, raw = false) => albumsRoute.POST(req('/api/admin/albums', { method: 'POST', body: raw ? String(body) : JSON.stringify(body) }));

beforeEach(() => {
  store.canWrite.mockReturnValue(true);
  store.saveAlbum.mockImplementation(async (a) => ({ ...a, updatedAt: '2026-11-15T00:00:00.000Z' }));
  store.removePhotoFiles.mockResolvedValue(undefined);
});

describe('/api/admin/albums', () => {
  it('sin token o con token inválido: 401 en GET, POST y DELETE', async () => {
    for (const [handler, method] of [[albumsRoute.GET, 'GET'], [albumsRoute.POST, 'POST'], [albumsRoute.DELETE, 'DELETE']] as const) {
      const res = await handler(req('/api/admin/albums?id=a1', { method, auth: false }));
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'No autorizado' });
    }
    const forged = await albumsRoute.GET(ctx(new Request('http://x/api/admin/albums', { headers: { authorization: 'Bearer 99999999999999.abc' } })));
    expect(forged.status).toBe(401);
  });

  it('GET lista todos los álbumes (también los ocultos)', async () => {
    store.listAlbums.mockResolvedValue([album(), album({ id: 'a2', published: false })]);
    const res = await albumsRoute.GET(req('/api/admin/albums'));
    expect((await res.json()).albums).toHaveLength(2);
  });

  it('GET con el almacén caído: 500 con el mensaje', async () => {
    store.listAlbums.mockRejectedValue({ message: 'timeout' });
    const res = await albumsRoute.GET(req('/api/admin/albums'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'timeout' });
  });

  it('POST en un almacén de solo lectura: 503 con la explicación', async () => {
    store.canWrite.mockReturnValue(false);
    const res = await postAlbum({ album: { title: 'X' } });
    expect(res.status).toBe(503);
    expect((await res.json()).error).toContain('SUPABASE_URL');
  });

  it('POST crea el álbum normalizado y devuelve lo guardado', async () => {
    store.listAlbums.mockResolvedValue([]);
    const res = await postAlbum({ album: { id: 'n1', title: ' Familia ', category: 'family', published: true } });
    expect(res.status).toBe(200);
    const saved = (await res.json()).album;
    expect(saved).toMatchObject({ id: 'n1', slug: 'familia', title: 'Familia', category: 'family', published: true, updatedAt: '2026-11-15T00:00:00.000Z' });
    expect(store.saveAlbum).toHaveBeenCalledWith(expect.objectContaining({ slug: 'familia' }));
  });

  it.each([
    ['sin título', { album: { title: '' } }, false],
    ['cuerpo null', null, false],
    ['JSON roto', '{"album":', true],
    ['fotos mal formadas', { album: { title: 'X', photos: [null] } }, false],
  ])('POST %s: 400 y no guarda', async (_name, body, raw) => {
    store.listAlbums.mockResolvedValue([]);
    const res = await postAlbum(body, raw);
    expect(res.status).toBe(400);
    expect(store.saveAlbum).not.toHaveBeenCalled();
  });

  it('POST borra los archivos de las fotos quitadas, después de guardar', async () => {
    const existing = album({ id: 'a1' });
    store.listAlbums.mockResolvedValue([existing]);
    const order: string[] = [];
    store.saveAlbum.mockImplementation(async (a) => { order.push('save'); return a; });
    store.removePhotoFiles.mockImplementation(async (p) => { order.push(`rm:${p.id}`); });
    const res = await postAlbum({ album: { ...existing, photos: [photo('p1')] } });
    expect(res.status).toBe(200);
    expect(order).toEqual(['save', 'rm:p2', 'rm:p3']);
  });

  it('POST: si guardar falla, no se borra ningún archivo (el álbum sigue apuntando a ellos)', async () => {
    const existing = album({ id: 'a1' });
    store.listAlbums.mockResolvedValue([existing]);
    store.saveAlbum.mockRejectedValue({ message: 'Supabase caído' });
    const res = await postAlbum({ album: { ...existing, photos: [photo('p1')] } });
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'Supabase caído' });
    expect(store.removePhotoFiles).not.toHaveBeenCalled();
  });

  it('POST: si borrar archivos falla, el guardado sigue contando (solo quedan huérfanos)', async () => {
    const existing = album({ id: 'a1' });
    store.listAlbums.mockResolvedValue([existing]);
    store.removePhotoFiles.mockRejectedValue(new Error('EACCES'));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await postAlbum({ album: { ...existing, photos: [] } });
    expect(res.status).toBe(200);
    expect(log).toHaveBeenCalled();
  });

  it('DELETE: 503 en solo lectura, 400 sin id, 200 al borrar, 500 si falla', async () => {
    store.canWrite.mockReturnValue(false);
    expect((await albumsRoute.DELETE(req('/api/admin/albums?id=a1', { method: 'DELETE' }))).status).toBe(503);
    store.canWrite.mockReturnValue(true);
    expect((await albumsRoute.DELETE(req('/api/admin/albums', { method: 'DELETE' }))).status).toBe(400);
    store.deleteAlbum.mockResolvedValue(undefined);
    const ok = await albumsRoute.DELETE(req('/api/admin/albums?id=a1', { method: 'DELETE' }));
    expect(await ok.json()).toEqual({ ok: true });
    expect(store.deleteAlbum).toHaveBeenCalledWith('a1');
    store.deleteAlbum.mockRejectedValue(new Error('no'));
    expect((await albumsRoute.DELETE(req('/api/admin/albums?id=a1', { method: 'DELETE' }))).status).toBe(500);
  });
});

describe('/api/admin/login', () => {
  afterEach(() => vi.useRealTimers());

  it('GET da el estado del panel y si el token vale', async () => {
    const anon = await (await loginRoute.GET(req('/api/admin/login', { auth: false }))).json();
    expect(anon).toEqual({ configured: true, backend: 'local', canWrite: true, authed: false });
    const authed = await (await loginRoute.GET(req('/api/admin/login'))).json();
    expect(authed.authed).toBe(true);
  });

  it('POST con la contraseña correcta devuelve un token válido al momento', async () => {
    const res = await loginRoute.POST(req('/api/admin/login', { method: 'POST', auth: false, body: JSON.stringify({ password: 'admin' }) }));
    const { token } = await res.json();
    expect(token).toMatch(/^\d+\.[0-9a-f]{64}$/);
  });

  it.each([
    ['contraseña incorrecta', JSON.stringify({ password: 'nope' })],
    ['cuerpo null', 'null'],
    ['JSON roto', '{'],
    ['contraseña numérica', JSON.stringify({ password: 123 })],
  ])('POST con %s: 401, pero solo tras 1 s de espera', async (_name, body) => {
    vi.useFakeTimers();
    let done = false;
    const pending = Promise.resolve(loginRoute.POST(req('/api/admin/login', { method: 'POST', auth: false, body }))).then((r) => { done = true; return r; });
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    const res = await pending;
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Contraseña incorrecta' });
  });
});

describe('/api/admin/upload', () => {
  const jpeg = () => sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#777' } }).jpeg().toBuffer();
  const upload = (form: FormData | string, auth = true) => uploadRoute.POST(req('/api/admin/upload', { method: 'POST', body: form, auth }));

  beforeEach(() => {
    store.storePhoto.mockImplementation(async (p) => ({ id: p.id, src: `/photos/albums/${p.albumSlug}/${p.id}.jpg`, thumb: 't', mid: 'm', w: p.width, h: p.height }));
  });

  it('401 sin token y 503 en solo lectura', async () => {
    expect((await upload(new FormData(), false)).status).toBe(401);
    store.canWrite.mockReturnValue(false);
    expect((await upload(new FormData())).status).toBe(503);
  });

  it('400 sin archivo o si no es un formulario', async () => {
    expect((await upload(new FormData())).status).toBe(400);
    const res = await upload('no es multipart');
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'Falta el archivo' });
  });

  it('redimensiona y guarda las tres versiones en la carpeta del álbum (dirección limpiada)', async () => {
    const fd = new FormData();
    fd.append('file', new File([new Uint8Array(await jpeg())], 'IMG_1.jpg', { type: 'image/jpeg' }));
    fd.append('albumSlug', 'Boda Málaga');
    const res = await upload(fd);
    expect(res.status).toBe(200);
    const arg = store.storePhoto.mock.calls[0][0];
    expect(arg).toMatchObject({ albumSlug: 'boda-malaga', width: 1600, height: 800 });
    expect(arg.id).toMatch(/^[0-9a-f]{8}$/);
    expect((await sharp(arg.thumb).metadata()).width).toBe(480);
    expect((await sharp(arg.mid).metadata()).width).toBe(960);
    expect((await res.json()).photo.src).toBe(`/photos/albums/boda-malaga/${arg.id}.jpg`);
  });

  it('sin albumSlug guarda en la carpeta «album»', async () => {
    const fd = new FormData();
    fd.append('file', new File([new Uint8Array(await jpeg())], 'a.jpg'));
    await upload(fd);
    expect(store.storePhoto.mock.calls[0][0].albumSlug).toBe('album');
  });

  it('un archivo que no es imagen: 500 con el error de sharp', async () => {
    const fd = new FormData();
    fd.append('file', new File(['hola'], 'a.jpg'));
    const res = await upload(fd);
    expect(res.status).toBe(500);
    expect((await res.json()).error).toBeTruthy();
    expect(store.storePhoto).not.toHaveBeenCalled();
  });
});

describe('/api/admin/seo', () => {
  it('401 sin token', async () => {
    expect((await seoRoute.GET(req('/api/admin/seo', { auth: false }))).status).toBe(401);
  });

  it('devuelve el informe sin caché', async () => {
    seo.buildSeoReport.mockResolvedValue({ generatedAt: 'x', pages: [] });
    const res = await seoRoute.GET(req('/api/admin/seo'));
    expect(res.headers.get('cache-control')).toBe('private, no-store');
    expect(await res.json()).toEqual({ generatedAt: 'x', pages: [] });
  });

  it('500 si el informe falla', async () => {
    seo.buildSeoReport.mockRejectedValue(new Error('cms'));
    const res = await seoRoute.GET(req('/api/admin/seo'));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: 'cms' });
  });
});
