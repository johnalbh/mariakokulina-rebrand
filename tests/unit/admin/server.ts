// Servidor /api/admin/* falso para los tests del panel: sustituye a fetch y guarda lo que recibe.
import { vi } from 'vitest';
import type { AdminStatus } from '../../../src/components/admin/useAdminSession';
import type { Album, AlbumPhoto } from '../../../src/lib/albums/types';

export const TOKEN = 'tok-valido';
export const PASSWORD = 'secreto';

interface Options {
  status?: Partial<AdminStatus>;
  albums?: Album[];
  /** Respuesta propia para un POST de álbum (p. ej. un error); undefined = comportamiento normal. */
  onPostAlbum?(album: Album, n: number): { status: number; body: unknown } | undefined;
  onUpload?(n: number): { status: number; body: unknown } | undefined;
  seo?: unknown;
}

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

export function adminServer(opts: Options = {}) {
  const albums: Album[] = structuredClone(opts.albums ?? []);
  const posts: Album[] = [];
  const deletes: string[] = [];
  let uploads = 0;
  let clock = Date.parse('2026-11-15T10:00:00Z');
  const sorted = () => albums.sort((a, b) => a.sort - b.sort || b.updatedAt.localeCompare(a.updatedAt));

  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost');
    const method = init.method ?? 'GET';
    const authed = (init.headers as Record<string, string> | undefined)?.Authorization === `Bearer ${TOKEN}`;
    const route = `${method} ${url.pathname}`;

    if (route === 'GET /api/admin/login') {
      return reply({ configured: true, backend: 'supabase', canWrite: true, ...opts.status, authed });
    }
    if (route === 'POST /api/admin/login') {
      const { password } = JSON.parse(String(init.body));
      return password === PASSWORD ? reply({ token: TOKEN }) : reply({ error: 'Contraseña incorrecta' }, 401);
    }
    if (!authed) return reply({ error: 'No autorizado' }, 401);

    if (route === 'GET /api/admin/albums') return reply({ albums: sorted() });
    if (route === 'POST /api/admin/albums') {
      const album = JSON.parse(String(init.body)).album as Album;
      posts.push(album);
      const custom = opts.onPostAlbum?.(album, posts.length);
      if (custom) return reply(custom.body, custom.status);
      clock += 1000;
      const saved = { ...album, slug: album.slug || album.title.toLowerCase().replace(/\s+/g, '-'), updatedAt: new Date(clock).toISOString() };
      const i = albums.findIndex((a) => a.id === saved.id);
      if (i >= 0) albums[i] = saved; else albums.push(saved);
      return reply({ album: saved });
    }
    if (route === 'DELETE /api/admin/albums') {
      const id = url.searchParams.get('id')!;
      deletes.push(id);
      albums.splice(albums.findIndex((a) => a.id === id), 1);
      return reply({ ok: true });
    }
    if (route === 'POST /api/admin/upload') {
      uploads++;
      const custom = opts.onUpload?.(uploads);
      if (custom) return reply(custom.body, custom.status);
      const id = `up${uploads}`;
      const photo: AlbumPhoto = { id, src: `/photos/albums/x/${id}.jpg`, thumb: `/photos/albums/x/${id}-thumb.jpg`, mid: `/photos/albums/x/${id}-mid.jpg`, w: 1600, h: 1067 };
      return reply({ photo });
    }
    if (route === 'GET /api/admin/seo') return reply(opts.seo ?? { generatedAt: '', pages: [] });
    return reply({ error: 'ruta desconocida' }, 404);
  });

  vi.stubGlobal('fetch', fetchMock);
  return { fetch: fetchMock, albums, posts, deletes, uploads: () => uploads, sorted };
}

/** Deja la sesión iniciada (token guardado como lo hace el panel). */
export const signIn = () => sessionStorage.setItem('mk-admin-token', TOKEN);
