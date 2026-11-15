// Almacén local contra una carpeta temporal (nunca toca src/data ni public/ del proyecto).
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createLocalStore } from '../../../src/lib/albums/local-store';
import type { AlbumBackend } from '../../../src/lib/albums/backend';
import { album, photo } from './fixtures';

let root: string;
let store: AlbumBackend;
const jsonFile = () => join(root, 'src/data/albums.json');
const readJson = () => JSON.parse(readFileSync(jsonFile(), 'utf8'));
const touch = (rel: string) => { const f = join(root, 'public', rel); mkdirSync(join(f, '..'), { recursive: true }); writeFileSync(f, 'x'); return f; };

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'mk-local-store-'));
  mkdirSync(join(root, 'src/data'), { recursive: true });
  store = createLocalStore(root);
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('lista', () => {
  it('sin albums.json no hay álbumes', async () => {
    expect(store.kind).toBe('local');
    expect(await store.list()).toEqual([]);
  });

  it('lee lo que hay en albums.json', async () => {
    writeFileSync(jsonFile(), JSON.stringify([album()]));
    expect(await store.list()).toEqual([album()]);
  });

  it('un albums.json roto lanza (y no se trata como vacío)', async () => {
    writeFileSync(jsonFile(), '<<<<<<< HEAD\n[');
    await expect(store.list()).rejects.toThrow();
  });

  it('con un albums.json roto, guardar no lo sobrescribe (no se pierden los álbumes)', async () => {
    const broken = '[{"id": "a1", ';
    writeFileSync(jsonFile(), broken);
    await expect(store.save(album({ id: 'nuevo' }))).rejects.toThrow();
    expect(readFileSync(jsonFile(), 'utf8')).toBe(broken);
  });

  it('un albums.json que no es una lista lanza', async () => {
    writeFileSync(jsonFile(), '{"albums": []}');
    await expect(store.list()).rejects.toThrow(/no contiene una lista/);
  });
});

describe('guardar', () => {
  it('añade un álbum nuevo al final y escribe JSON legible', async () => {
    await store.save(album({ id: 'a1' }));
    await store.save(album({ id: 'a2', slug: 'otro' }));
    expect(readJson().map((a: { id: string }) => a.id)).toEqual(['a1', 'a2']);
    expect(readFileSync(jsonFile(), 'utf8')).toContain('\n  {');
  });

  it('reemplaza el álbum con el mismo id en su sitio', async () => {
    await store.save(album({ id: 'a1' }));
    await store.save(album({ id: 'a2', slug: 'otro' }));
    await store.save(album({ id: 'a1', title: 'Cambiado' }));
    expect(readJson().map((a: { title: string }) => a.title)).toEqual(['Cambiado', 'Boda en Marbella']);
  });
});

describe('fotos', () => {
  it('storePhoto escribe las tres versiones y devuelve sus URLs públicas', async () => {
    const p = await store.storePhoto({ albumSlug: 'boda', id: 'abc', large: Buffer.from('L'), mid: Buffer.from('M'), thumb: Buffer.from('T'), width: 1600, height: 900 });
    expect(p).toEqual({ id: 'abc', src: '/photos/albums/boda/abc.jpg', thumb: '/photos/albums/boda/abc-thumb.jpg', mid: '/photos/albums/boda/abc-mid.jpg', w: 1600, h: 900 });
    expect(readFileSync(join(root, 'public/photos/albums/boda/abc.jpg'), 'utf8')).toBe('L');
    expect(readFileSync(join(root, 'public/photos/albums/boda/abc-mid.jpg'), 'utf8')).toBe('M');
    expect(readFileSync(join(root, 'public/photos/albums/boda/abc-thumb.jpg'), 'utf8')).toBe('T');
  });

  it('storePhoto sin intermedia no la escribe ni la devuelve', async () => {
    const p = await store.storePhoto({ albumSlug: 'boda', id: 'abc', large: Buffer.from('L'), thumb: Buffer.from('T'), width: 10, height: 10 });
    expect(p.mid).toBeUndefined();
    expect(existsSync(join(root, 'public/photos/albums/boda/abc-mid.jpg'))).toBe(false);
  });

  it('removePhotoFiles borra las tres versiones', async () => {
    const files = ['p1.jpg', 'p1-mid.jpg', 'p1-thumb.jpg'].map((f) => touch(`photos/albums/boda/${f}`));
    await store.removePhotoFiles(photo('p1'));
    expect(files.some(existsSync)).toBe(false);
  });

  it('no borra fotos de demo fuera de /photos/albums/', async () => {
    const demo = touch('photos/portfolio/w1.jpg');
    await store.removePhotoFiles(photo('w1', '/photos/portfolio'));
    expect(existsSync(demo)).toBe(true);
  });

  it('una URL con «..» no puede borrar archivos fuera de la carpeta de álbumes', async () => {
    writeFileSync(jsonFile(), '[]');
    const outside = '/photos/albums/../../../src/data/albums.json';
    await store.removePhotoFiles({ id: 'x', src: outside, thumb: outside, w: 1, h: 1 });
    expect(existsSync(jsonFile())).toBe(true);
  });

  it('no falla si los archivos ya no existen', async () => {
    await expect(store.removePhotoFiles(photo('fantasma'))).resolves.toBeUndefined();
  });
});

describe('borrar álbum', () => {
  it('lo quita de albums.json y borra su carpeta', async () => {
    touch('photos/albums/boda-en-marbella/p1.jpg');
    await store.save(album({ id: 'a1', photos: [photo('p1', '/photos/albums/boda-en-marbella')] }));
    await store.save(album({ id: 'a2', slug: 'otro' }));
    await store.remove('a1');
    expect(readJson().map((a: { id: string }) => a.id)).toEqual(['a2']);
    expect(existsSync(join(root, 'public/photos/albums/boda-en-marbella'))).toBe(false);
  });

  it('borra también las fotos que quedaron en la carpeta de una dirección anterior', async () => {
    const old = touch('photos/albums/direccion-vieja/p1.jpg');
    await store.save(album({ id: 'a1', slug: 'direccion-nueva', photos: [photo('p1', '/photos/albums/direccion-vieja')] }));
    await store.remove('a1');
    expect(existsSync(old)).toBe(false);
  });

  it('una dirección vacía no borra la carpeta de todos los álbumes', async () => {
    const other = touch('photos/albums/otro/x.jpg');
    await store.save(album({ id: 'a1', slug: '', photos: [] }));
    await store.remove('a1');
    expect(existsSync(other)).toBe(true);
  });

  it('un id que no existe no cambia nada', async () => {
    await store.save(album({ id: 'a1' }));
    await store.remove('nada');
    expect(readJson()).toHaveLength(1);
  });
});
