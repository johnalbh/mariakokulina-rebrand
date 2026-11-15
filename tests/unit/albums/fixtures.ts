// Datos de prueba de álbumes y un Supabase falso en memoria (sin red) para los tests de álbumes y del panel.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Album, AlbumPhoto } from '../../../src/lib/albums/types';

export const SUPA_PUBLIC = 'https://demo.supabase.co/storage/v1/object/public';

export const photo = (id: string, base = '/photos/albums/boda', extra: Partial<AlbumPhoto> = {}): AlbumPhoto => ({
  id, src: `${base}/${id}.jpg`, thumb: `${base}/${id}-thumb.jpg`, mid: `${base}/${id}-mid.jpg`, w: 1600, h: 1067, ...extra,
});

export const album = (over: Partial<Album> = {}): Album => ({
  id: 'a1',
  slug: 'boda-en-marbella',
  title: 'Boda en Marbella',
  category: 'wedding',
  location: 'Marbella',
  date: 'Junio 2026',
  coverId: null,
  published: true,
  sort: 0,
  photos: [photo('p1'), photo('p2'), photo('p3')],
  updatedAt: '2026-06-01T10:00:00.000Z',
  ...over,
});

type Op = 'select' | 'upsert' | 'delete' | 'upload' | 'remove';

/** Cliente de Supabase falso: tabla `albums` y bucket en memoria, con registro de llamadas y fallos a demanda. */
export function fakeSupabase(rows: Album[] = []) {
  const table = new Map(rows.map((a) => [a.id, structuredClone(a)]));
  const bucket = new Map<string, Buffer>();
  const calls = { order: [] as string[], upsert: [] as { row: Record<string, unknown>; opts: unknown }[], deleted: [] as string[], uploads: [] as { path: string; opts: unknown }[], removed: [] as string[][], log: [] as string[] };
  const failures = new Map<Op, string>();
  const fail = (op: Op) => {
    const message = failures.get(op);
    return message ? { message, code: 'XX000' } : null;
  };

  const client = {
    from(name: string) {
      return {
        select: () => ({
          order: async (col: string) => {
            calls.order.push(`${name}.${col}`);
            calls.log.push('select');
            const error = fail('select');
            return error ? { data: null, error } : { data: [...table.values()].map((data) => ({ data })), error: null };
          },
        }),
        upsert: async (row: Record<string, unknown>, opts: unknown) => {
          calls.upsert.push({ row, opts });
          calls.log.push('upsert');
          const error = fail('upsert');
          if (!error) table.set(String(row.id), row.data as Album);
          return { error };
        },
        delete: () => ({
          eq: async (_col: string, id: string) => {
            calls.log.push('delete');
            const error = fail('delete');
            if (!error) { table.delete(id); calls.deleted.push(id); }
            return { error };
          },
        }),
      };
    },
    storage: {
      from: (name: string) => ({
        upload: async (path: string, body: Buffer, opts: unknown) => {
          calls.uploads.push({ path, opts });
          const error = fail('upload');
          if (!error) bucket.set(path, body);
          return { data: error ? null : { path }, error };
        },
        getPublicUrl: (path: string) => ({ data: { publicUrl: `${SUPA_PUBLIC}/${name}/${path}` } }),
        remove: async (paths: string[]) => {
          calls.removed.push(paths);
          calls.log.push('remove');
          paths.forEach((p) => bucket.delete(p));
          return { data: [], error: fail('remove') };
        },
      }),
    },
  };

  return {
    client: client as unknown as SupabaseClient,
    table,
    bucket,
    calls,
    /** La próxima operación `op` (y las siguientes) devuelve este error. */
    failOn(op: Op, message: string) { failures.set(op, message); },
  };
}
