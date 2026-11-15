// Almacén de álbumes. Dos backends con el mismo contrato (backend.ts):
//   · Supabase (producción): supabase-store.ts — tabla `albums` + bucket `albums`.
//   · Local (desarrollo sin Supabase): local-store.ts — src/data/albums.json + public/photos/albums/<slug>/.
// La web pública y el panel de administración usan solo estas funciones.
import { supabaseAdmin } from '../booking/supabase';
import type { AlbumBackend, BackendKind, PhotoUpload } from './backend';
import { createLocalStore } from './local-store';
import { createSupabaseStore } from './supabase-store';
import { isLive, type Album, type AlbumPhoto } from './types';

const store: AlbumBackend = supabaseAdmin ? createSupabaseStore(supabaseAdmin) : createLocalStore(process.cwd());

export const backend = (): BackendKind => store.kind;
/** El almacén local solo puede escribir en desarrollo (en Vercel el sistema de archivos es de solo lectura). */
export const canWrite = () => store.kind === 'supabase' || import.meta.env.DEV;

/** Orden del portafolio; a igualdad, el editado más recientemente primero. */
export const bySort = (a: Album, b: Album) => a.sort - b.sort || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '');

/** Todos los álbumes (incluidos los no publicados) — para el panel. */
export async function listAlbums(): Promise<Album[]> {
  return (await store.list()).sort(bySort);
}

/** Solo publicados y con al menos una foto — para la web. */
export async function publishedAlbums(): Promise<Album[]> {
  return (await listAlbums()).filter(isLive);
}

export async function getAlbum(slug: string): Promise<Album | null> {
  return (await listAlbums()).find((a) => a.slug === slug) ?? null;
}

/** Guarda el álbum con la hora de esta edición y lo devuelve tal como quedó guardado. */
export async function saveAlbum(album: Album): Promise<Album> {
  const stamped = { ...album, updatedAt: new Date().toISOString() };
  await store.save(stamped);
  return stamped;
}

export const deleteAlbum = (id: string): Promise<void> => store.remove(id);

/** Guarda una foto ya redimensionada (grande + intermedia + miniatura) y devuelve sus URLs públicas. */
export const storePhoto = (photo: PhotoUpload): Promise<AlbumPhoto> => store.storePhoto(photo);

export const removePhotoFiles = (photo: AlbumPhoto): Promise<void> => store.removePhotoFiles(photo);
