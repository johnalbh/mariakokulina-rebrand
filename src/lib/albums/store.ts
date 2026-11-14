// Almacén de álbumes. Dos backends:
//   · Supabase (producción): tabla `albums` (fila = álbum, documento en `data` jsonb) + bucket `albums`.
//   · Local (desarrollo sin Supabase): src/data/albums.json + public/photos/albums/<slug>/.
// La web pública y el panel de administración usan solo estas funciones.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { supabaseAdmin } from '../booking/supabase';
import type { Album, AlbumPhoto } from './types';

const LOCAL_JSON = join(process.cwd(), 'src/data/albums.json');
const LOCAL_DIR = join(process.cwd(), 'public/photos/albums');
const BUCKET = 'albums';

export const backend = (): 'supabase' | 'local' => (supabaseAdmin ? 'supabase' : 'local');
/** El almacén local solo puede escribir en desarrollo (en Vercel el sistema de archivos es de solo lectura). */
export const canWrite = () => backend() === 'supabase' || import.meta.env.DEV;

const readLocal = (): Album[] => {
  try { return JSON.parse(readFileSync(LOCAL_JSON, 'utf8')) as Album[]; } catch { return []; }
};
const writeLocal = (albums: Album[]) => writeFileSync(LOCAL_JSON, JSON.stringify(albums, null, 2));

const bySort = (a: Album, b: Album) => a.sort - b.sort || b.updatedAt.localeCompare(a.updatedAt);

/** Todos los álbumes (incluidos los no publicados) — para el panel. */
export async function listAlbums(): Promise<Album[]> {
  if (supabaseAdmin) {
    const { data, error } = await supabaseAdmin.from('albums').select('data').order('sort');
    if (error) throw error;
    return (data ?? []).map((r: { data: Album }) => r.data).sort(bySort);
  }
  return readLocal().sort(bySort);
}

/** Solo publicados y con al menos una foto — para la web. */
export async function publishedAlbums(): Promise<Album[]> {
  return (await listAlbums()).filter((a) => a.published && a.photos.length > 0);
}

export async function getAlbum(slug: string): Promise<Album | null> {
  return (await listAlbums()).find((a) => a.slug === slug) ?? null;
}

export async function saveAlbum(album: Album): Promise<Album> {
  album.updatedAt = new Date().toISOString();
  if (supabaseAdmin) {
    const { error } = await supabaseAdmin.from('albums').upsert(
      { id: album.id, slug: album.slug, sort: album.sort, published: album.published, data: album, updated_at: album.updatedAt },
      { onConflict: 'id' },
    );
    if (error) throw error;
    return album;
  }
  const all = readLocal();
  const i = all.findIndex((a) => a.id === album.id);
  if (i >= 0) all[i] = album; else all.push(album);
  writeLocal(all);
  return album;
}

export async function deleteAlbum(id: string): Promise<void> {
  if (supabaseAdmin) {
    const album = (await listAlbums()).find((a) => a.id === id);
    if (album?.photos.length) {
      const paths = album.photos.flatMap((p) => [p.src, p.thumb]).map((u) => u.split(`/${BUCKET}/`)[1]).filter(Boolean);
      if (paths.length) await supabaseAdmin.storage.from(BUCKET).remove(paths);
    }
    const { error } = await supabaseAdmin.from('albums').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  const all = readLocal();
  const album = all.find((a) => a.id === id);
  if (album && existsSync(join(LOCAL_DIR, album.slug))) rmSync(join(LOCAL_DIR, album.slug), { recursive: true, force: true });
  writeLocal(all.filter((a) => a.id !== id));
}

/** Guarda una foto ya redimensionada (grande + miniatura) y devuelve sus URLs públicas. */
export async function storePhoto(albumSlug: string, id: string, large: Buffer, thumb: Buffer, w: number, h: number, mid?: Buffer): Promise<AlbumPhoto> {
  if (supabaseAdmin) {
    const base = `${albumSlug}/${id}`;
    const up = async (path: string, body: Buffer) => {
      const { error } = await supabaseAdmin!.storage.from(BUCKET).upload(path, body, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
      if (error) throw error;
      return supabaseAdmin!.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    };
    const src = await up(`${base}.jpg`, large);
    const th = await up(`${base}-thumb.jpg`, thumb);
    const md = mid ? await up(`${base}-mid.jpg`, mid) : undefined;
    return { id, src, thumb: th, mid: md, w, h };
  }
  const dir = join(LOCAL_DIR, albumSlug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}.jpg`), large);
  writeFileSync(join(dir, `${id}-thumb.jpg`), thumb);
  if (mid) writeFileSync(join(dir, `${id}-mid.jpg`), mid);
  return {
    id,
    src: `/photos/albums/${albumSlug}/${id}.jpg`,
    thumb: `/photos/albums/${albumSlug}/${id}-thumb.jpg`,
    mid: mid ? `/photos/albums/${albumSlug}/${id}-mid.jpg` : undefined,
    w, h,
  };
}

export async function removePhotoFiles(photo: AlbumPhoto): Promise<void> {
  if (supabaseAdmin) {
    const paths = [photo.src, photo.thumb, photo.mid].filter((u): u is string => Boolean(u)).map((u) => u.split(`/${BUCKET}/`)[1]).filter(Boolean);
    if (paths.length) await supabaseAdmin.storage.from(BUCKET).remove(paths);
    return;
  }
  for (const u of [photo.src, photo.thumb, photo.mid]) {
    if (!u) continue;
    if (!u.startsWith('/photos/albums/')) continue; // fotos de demo (portfolio/) no se borran
    const f = join(process.cwd(), 'public', u);
    if (existsSync(f)) rmSync(f, { force: true });
  }
}
