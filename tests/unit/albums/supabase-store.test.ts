// Almacén de Supabase con un cliente falso en memoria (sin red).
import { describe, expect, it } from 'vitest';
import { createSupabaseStore } from '../../../src/lib/albums/supabase-store';
import { SUPA_PUBLIC, album, fakeSupabase, photo } from './fixtures';

const base = `${SUPA_PUBLIC}/albums/boda`;
const remoteAlbum = (over = {}) => album({ id: 'a1', photos: [photo('p1', base), photo('p2', base, { mid: undefined })], ...over });

describe('almacén Supabase', () => {
  it('lista los documentos de la tabla, pidiéndolos por orden', async () => {
    const fake = fakeSupabase([remoteAlbum(), remoteAlbum({ id: 'a2', slug: 'b' })]);
    const store = createSupabaseStore(fake.client);
    expect(store.kind).toBe('supabase');
    expect((await store.list()).map((a) => a.id)).toEqual(['a1', 'a2']);
    expect(fake.calls.order).toEqual(['albums.sort']);
  });

  it('un error al listar se lanza', async () => {
    const fake = fakeSupabase();
    fake.failOn('select', 'sin conexión');
    await expect(createSupabaseStore(fake.client).list()).rejects.toMatchObject({ message: 'sin conexión' });
  });

  it('guarda una fila con columnas para ordenar y el álbum entero en `data`', async () => {
    const fake = fakeSupabase();
    const a = remoteAlbum({ sort: 4, published: false });
    await createSupabaseStore(fake.client).save(a);
    expect(fake.calls.upsert[0]).toEqual({
      row: { id: 'a1', slug: 'boda-en-marbella', sort: 4, published: false, data: a, updated_at: a.updatedAt },
      opts: { onConflict: 'id' },
    });
  });

  it('un error al guardar se lanza', async () => {
    const fake = fakeSupabase();
    fake.failOn('upsert', 'RLS');
    await expect(createSupabaseStore(fake.client).save(remoteAlbum())).rejects.toMatchObject({ message: 'RLS' });
  });

  it('borrar un álbum borra la fila y todas las versiones de sus fotos (también la intermedia)', async () => {
    const fake = fakeSupabase([remoteAlbum()]);
    await createSupabaseStore(fake.client).remove('a1');
    expect(fake.calls.deleted).toEqual(['a1']);
    expect(fake.calls.removed.flat().sort()).toEqual(['boda/p1-mid.jpg', 'boda/p1-thumb.jpg', 'boda/p1.jpg', 'boda/p2-thumb.jpg', 'boda/p2.jpg']);
  });

  it('si no se puede borrar la fila, no borra las fotos', async () => {
    const fake = fakeSupabase([remoteAlbum()]);
    fake.failOn('delete', 'bloqueado');
    await expect(createSupabaseStore(fake.client).remove('a1')).rejects.toMatchObject({ message: 'bloqueado' });
    expect(fake.calls.removed).toEqual([]);
    expect(fake.calls.log).toEqual(['select', 'delete']);
  });

  it('las fotos de demo (rutas locales sin el bucket) no se piden borrar', async () => {
    const fake = fakeSupabase([album({ id: 'a1', photos: [photo('w1', '/photos/portfolio')] })]);
    await createSupabaseStore(fake.client).remove('a1');
    expect(fake.calls.removed).toEqual([]);
  });

  it('storePhoto sube las tres versiones con caché larga y devuelve las URLs públicas', async () => {
    const fake = fakeSupabase();
    const p = await createSupabaseStore(fake.client).storePhoto({ albumSlug: 'boda', id: 'abc', large: Buffer.from('L'), mid: Buffer.from('M'), thumb: Buffer.from('T'), width: 1600, height: 1000 });
    expect(p).toEqual({ id: 'abc', src: `${base}/abc.jpg`, thumb: `${base}/abc-thumb.jpg`, mid: `${base}/abc-mid.jpg`, w: 1600, h: 1000 });
    expect(fake.calls.uploads.map((u) => u.path)).toEqual(['boda/abc.jpg', 'boda/abc-thumb.jpg', 'boda/abc-mid.jpg']);
    expect(fake.calls.uploads[0].opts).toEqual({ contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
  });

  it('storePhoto sin intermedia sube dos archivos', async () => {
    const fake = fakeSupabase();
    const p = await createSupabaseStore(fake.client).storePhoto({ albumSlug: 'boda', id: 'abc', large: Buffer.from('L'), thumb: Buffer.from('T'), width: 1, height: 1 });
    expect(p.mid).toBeUndefined();
    expect(fake.calls.uploads).toHaveLength(2);
  });

  it('un error al subir se lanza', async () => {
    const fake = fakeSupabase();
    fake.failOn('upload', 'cuota superada');
    await expect(createSupabaseStore(fake.client).storePhoto({ albumSlug: 'b', id: 'x', large: Buffer.from(''), thumb: Buffer.from(''), width: 1, height: 1 }))
      .rejects.toMatchObject({ message: 'cuota superada' });
  });

  it('removePhotoFiles saca la ruta dentro del bucket de cada URL', async () => {
    const fake = fakeSupabase();
    await createSupabaseStore(fake.client).removePhotoFiles(photo('p1', base));
    expect(fake.calls.removed).toEqual([['boda/p1.jpg', 'boda/p1-mid.jpg', 'boda/p1-thumb.jpg']]);
  });
});
