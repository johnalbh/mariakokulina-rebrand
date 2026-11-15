// Fachada store.ts: elige el almacén (Supabase si está configurado; si no, local en process.cwd()),
// ordena, filtra lo publicado y pone la hora a cada guardado.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SUPA_PUBLIC, album, fakeSupabase, photo } from './fixtures';

const supabase = vi.hoisted(() => ({ client: null as unknown }));
vi.mock('../../../src/lib/booking/supabase', () => ({
  get supabaseAdmin() { return supabase.client; },
}));

const loadStore = async () => {
  vi.resetModules();
  return import('../../../src/lib/albums/store');
};

describe('sin Supabase: almacén local en process.cwd()', () => {
  let root: string;
  let cwd: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mk-store-'));
    mkdirSync(join(root, 'src/data'), { recursive: true });
    cwd = process.cwd();
    process.chdir(root);
    supabase.client = null;
  });
  afterEach(() => { process.chdir(cwd); rmSync(root, { recursive: true, force: true }); });

  const seed = (albums: unknown[]) => writeFileSync(join(root, 'src/data/albums.json'), JSON.stringify(albums));

  it('usa el almacén local y solo escribe en desarrollo', async () => {
    const store = await loadStore();
    expect(store.backend()).toBe('local');
    expect(store.canWrite()).toBe(true);
    vi.stubEnv('DEV', false);
    expect(store.canWrite()).toBe(false);
  });

  it('ordena por `sort` y, a igualdad, el editado más recientemente primero', async () => {
    seed([
      album({ id: 'c', sort: 2 }),
      album({ id: 'viejo', sort: 1, updatedAt: '2026-01-01T00:00:00Z' }),
      album({ id: 'nuevo', sort: 1, updatedAt: '2026-05-01T00:00:00Z' }),
      album({ id: 'a', sort: 0 }),
    ]);
    const store = await loadStore();
    expect((await store.listAlbums()).map((a) => a.id)).toEqual(['a', 'nuevo', 'viejo', 'c']);
  });

  it('un álbum sin updatedAt (datos antiguos) no rompe el orden', async () => {
    seed([album({ id: 'x', sort: 0 }), { ...album({ id: 'y', sort: 0 }), updatedAt: undefined }]);
    const store = await loadStore();
    expect((await store.listAlbums()).map((a) => a.id)).toEqual(['x', 'y']);
  });

  it('publishedAlbums deja solo los publicados con fotos', async () => {
    seed([album({ id: 'ok' }), album({ id: 'oculto', published: false }), album({ id: 'vacio', photos: [] })]);
    const store = await loadStore();
    expect((await store.publishedAlbums()).map((a) => a.id)).toEqual(['ok']);
  });

  it('getAlbum busca por dirección (también los no publicados) o devuelve null', async () => {
    seed([album({ id: 'a1', slug: 'boda', published: false })]);
    const store = await loadStore();
    expect((await store.getAlbum('boda'))?.id).toBe('a1');
    expect(await store.getAlbum('nada')).toBeNull();
  });

  it('saveAlbum pone la hora del guardado, devuelve lo guardado y no modifica el objeto recibido', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-15T12:00:00Z'), toFake: ['Date'] });
    const store = await loadStore();
    const input = album({ updatedAt: '' });
    const saved = await store.saveAlbum(input);
    vi.useRealTimers();
    expect(saved.updatedAt).toBe('2026-11-15T12:00:00.000Z');
    expect(input.updatedAt).toBe('');
    expect(JSON.parse(readFileSync(join(root, 'src/data/albums.json'), 'utf8'))[0].updatedAt).toBe(saved.updatedAt);
  });

  it('deleteAlbum, storePhoto y removePhotoFiles van al almacén local', async () => {
    seed([album({ id: 'a1', photos: [] })]);
    const store = await loadStore();
    const p = await store.storePhoto({ albumSlug: 'boda', id: 'n1', large: Buffer.from('L'), thumb: Buffer.from('T'), width: 1, height: 1 });
    expect(p.src).toBe('/photos/albums/boda/n1.jpg');
    await store.removePhotoFiles(p);
    await store.deleteAlbum('a1');
    expect(await store.listAlbums()).toEqual([]);
  });
});

describe('con Supabase', () => {
  afterEach(() => { supabase.client = null; });

  it('usa Supabase y siempre puede escribir', async () => {
    supabase.client = fakeSupabase().client;
    vi.stubEnv('DEV', false);
    const store = await loadStore();
    expect(store.backend()).toBe('supabase');
    expect(store.canWrite()).toBe(true);
  });

  it('deleteAlbum borra también la versión intermedia de cada foto del bucket', async () => {
    const fake = fakeSupabase([album({ id: 'a1', photos: [photo('p1', `${SUPA_PUBLIC}/albums/boda`)] })]);
    supabase.client = fake.client;
    const store = await loadStore();
    await store.deleteAlbum('a1');
    expect(fake.calls.removed.flat()).toContain('boda/p1-mid.jpg');
  });

  it('saveAlbum guarda en la tabla con la hora nueva', async () => {
    const fake = fakeSupabase();
    supabase.client = fake.client;
    const store = await loadStore();
    const saved = await store.saveAlbum(album({ updatedAt: '' }));
    expect(fake.calls.upsert[0].row.updated_at).toBe(saved.updatedAt);
    expect(saved.updatedAt).not.toBe('');
  });
});
