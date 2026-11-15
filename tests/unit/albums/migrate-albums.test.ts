// scripts/migrate-albums-to-supabase.mjs: plan de subida, migración con Supabase falso y el comando sin red.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { checkSchema, migrate, planUploads, runPool } from '../../../scripts/migrate-albums-to-supabase.mjs';
import { SUPA_PUBLIC, album, fakeSupabase, photo } from './fixtures';

const local = () => album({ id: 'a1', slug: 'boda', photos: [photo('p1', '/photos/albums/boda'), photo('p2', '/photos/albums/boda', { mid: undefined })] });

describe('planUploads', () => {
  it('un archivo por versión local, con su ruta en el bucket', () => {
    const jobs = planUploads([local()], '/raiz');
    expect(jobs.map((j: { key: string; local: string; path: string }) => [j.key, j.local, j.path])).toEqual([
      ['src', '/raiz/public/photos/albums/boda/p1.jpg', 'boda/p1.jpg'],
      ['mid', '/raiz/public/photos/albums/boda/p1-mid.jpg', 'boda/p1-mid.jpg'],
      ['thumb', '/raiz/public/photos/albums/boda/p1-thumb.jpg', 'boda/p1-thumb.jpg'],
      ['src', '/raiz/public/photos/albums/boda/p2.jpg', 'boda/p2.jpg'],
      ['thumb', '/raiz/public/photos/albums/boda/p2-thumb.jpg', 'boda/p2-thumb.jpg'],
    ]);
  });

  it('salta lo que ya está en Supabase (URLs http/https)', () => {
    const remote = album({ photos: [photo('p1', `${SUPA_PUBLIC}/albums/boda`)] });
    expect(planUploads([remote])).toEqual([]);
  });
});

describe('runPool', () => {
  it('procesa todo sin pasar de `parallel` a la vez', async () => {
    let active = 0;
    let peak = 0;
    const seen: number[] = [];
    await runPool([1, 2, 3, 4, 5, 6, 7], 3, async (n: number) => {
      active++; peak = Math.max(peak, active);
      await new Promise((r) => setTimeout(r, 1));
      seen.push(n); active--;
    });
    expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(peak).toBe(3);
  });

  it('el primer error se propaga', async () => {
    await expect(runPool([1, 2], 2, async (n: number) => { if (n === 2) throw new Error('falla 2'); })).rejects.toThrow('falla 2');
  });

  it('una lista vacía termina al momento', async () => {
    await expect(runPool([], 6, async () => {})).resolves.toBeUndefined();
  });
});

describe('checkSchema', () => {
  it('null si la tabla y el bucket existen', async () => {
    const supa = { from: () => ({ select: () => ({ limit: async () => ({ error: null }) }) }), storage: { getBucket: async () => ({ error: null }) } };
    expect(await checkSchema(supa)).toBeNull();
  });

  it('explica qué falta', async () => {
    const noTable = { from: () => ({ select: () => ({ limit: async () => ({ error: { message: 'relation does not exist' } }) }) }), storage: { getBucket: async () => ({ error: null }) } };
    expect(await checkSchema(noTable)).toMatch(/tabla `albums`.*relation does not exist/);
    const noBucket = { from: () => ({ select: () => ({ limit: async () => ({ error: null }) }) }), storage: { getBucket: async () => ({ error: { message: 'not found' } }) } };
    expect(await checkSchema(noBucket)).toMatch(/bucket `albums`/);
  });
});

describe('migrate', () => {
  it('sube cada archivo, apunta las fotos a sus URLs públicas y guarda cada álbum', async () => {
    const fake = fakeSupabase();
    const albums = [local()];
    const jobs = planUploads(albums, '/raiz');
    const log = vi.fn();
    const readFile = vi.fn((p: string) => Buffer.from(p));
    await migrate(albums, jobs, fake.client, { log, readFile: readFile as never, parallel: 2 });
    expect([...fake.bucket.keys()].sort()).toEqual(['boda/p1-mid.jpg', 'boda/p1-thumb.jpg', 'boda/p1.jpg', 'boda/p2-thumb.jpg', 'boda/p2.jpg']);
    expect(fake.bucket.get('boda/p1.jpg')?.toString()).toBe('/raiz/public/photos/albums/boda/p1.jpg');
    expect(albums[0].photos[0]).toMatchObject({ src: `${SUPA_PUBLIC}/albums/boda/p1.jpg`, mid: `${SUPA_PUBLIC}/albums/boda/p1-mid.jpg` });
    expect(albums[0].photos[1].mid).toBeUndefined();
    expect(fake.calls.upsert[0].row).toMatchObject({ id: 'a1', slug: 'boda', data: albums[0] });
    expect(log).toHaveBeenCalledWith('  5 / 5');
    expect(log).toHaveBeenCalledWith('✓ boda (2 fotos)');
  });

  it('un álbum sin updatedAt recibe la hora actual', async () => {
    const fake = fakeSupabase();
    const albums = [album({ photos: [], updatedAt: '' })];
    await migrate(albums, [], fake.client, { log: () => {} });
    expect(albums[0].updatedAt).not.toBe('');
  });

  it('un error de subida detiene la migración con la ruta del archivo', async () => {
    const fake = fakeSupabase();
    fake.failOn('upload', 'cuota');
    const albums = [local()];
    await expect(migrate(albums, planUploads(albums), fake.client, { log: () => {}, readFile: (() => Buffer.from('')) as never })).rejects.toThrow(/boda\/p1.*cuota/);
    expect(fake.calls.upsert).toEqual([]);
  });

  it('un error al guardar un álbum lleva su dirección', async () => {
    const fake = fakeSupabase();
    fake.failOn('upsert', 'RLS');
    await expect(migrate([album({ photos: [] })], [], fake.client, { log: () => {} })).rejects.toThrow('boda-en-marbella: RLS');
  });
});

describe('comando (sin red)', () => {
  const SCRIPT = resolve('scripts/migrate-albums-to-supabase.mjs');
  let root: string;
  // Un Supabase que no existe: createClient no conecta al crearse y --dry-run no llega a llamarlo.
  const run = (args: string[], withEnv = true) => {
    const env: NodeJS.ProcessEnv = { ...process.env, SUPABASE_URL: 'http://127.0.0.1:9', SUPABASE_SERVICE_ROLE_KEY: 'clave-falsa' };
    if (!withEnv) { delete env.SUPABASE_URL; delete env.SUPABASE_SERVICE_ROLE_KEY; }
    return spawnSync(process.execPath, [SCRIPT, ...args], { cwd: root, env, encoding: 'utf8' });
  };
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mk-migrate-'));
    mkdirSync(join(root, 'src/data'), { recursive: true });
    writeFileSync(join(root, 'src/data/albums.json'), JSON.stringify([local()]));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it('sin credenciales sale con 1 y lo explica', () => {
    const r = run(['--dry-run'], false);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY');
  });

  it('si faltan archivos locales sale con 1 antes de subir nada', () => {
    const r = run(['--dry-run']);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('Faltan 5 archivos locales');
  });

  it('--dry-run cuenta lo que subiría y sale sin tocar Supabase', () => {
    const dir = join(root, 'public/photos/albums/boda');
    mkdirSync(dir, { recursive: true });
    for (const f of ['p1.jpg', 'p1-mid.jpg', 'p1-thumb.jpg', 'p2.jpg', 'p2-thumb.jpg']) writeFileSync(join(dir, f), 'x');
    const r = run(['--dry-run']);
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('1 álbumes · 2 fotos · 5 archivos por subir (simulación)');
  });
});
