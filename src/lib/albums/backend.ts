// Contrato común de los dos almacenes de álbumes (local-store.ts y supabase-store.ts).
// store.ts elige uno al arrancar; el resto de la web solo usa las funciones de store.ts.
import type { Album, AlbumPhoto } from './types';

export type BackendKind = 'supabase' | 'local';

/** Versiones ya redimensionadas de una foto nueva (ver images.ts). */
export interface PhotoUpload {
  albumSlug: string;
  id: string;
  large: Buffer;
  mid?: Buffer;
  thumb: Buffer;
  width: number;
  height: number;
}

export interface AlbumBackend {
  readonly kind: BackendKind;
  /** Todos los álbumes, sin un orden garantizado. */
  list(): Promise<Album[]>;
  /** Crea o reemplaza el álbum con ese id. */
  save(album: Album): Promise<void>;
  /** Borra el álbum y los archivos de sus fotos. */
  remove(id: string): Promise<void>;
  /** Guarda las versiones de una foto y devuelve sus URLs públicas. */
  storePhoto(photo: PhotoUpload): Promise<AlbumPhoto>;
  removePhotoFiles(photo: AlbumPhoto): Promise<void>;
}

export type PhotoVariant = 'large' | 'mid' | 'thumb';

/** Nombre del archivo de cada versión: <id>.jpg · <id>-mid.jpg · <id>-thumb.jpg. */
export const photoFileName = (id: string, variant: PhotoVariant) => `${id}${variant === 'large' ? '' : `-${variant}`}.jpg`;

/** URLs de todas las versiones guardadas de una foto. */
export const photoUrls = (p: AlbumPhoto) => [p.src, p.mid, p.thumb].filter((u): u is string => Boolean(u));
