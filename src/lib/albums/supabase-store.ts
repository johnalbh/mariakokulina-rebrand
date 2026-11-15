// Almacén en Supabase (producción): tabla `albums` (fila = álbum, documento en `data` jsonb) + bucket `albums`.
// Se crea con supabase/migrations/20260906120000_albums.sql.
import type { SupabaseClient } from '@supabase/supabase-js';
import { photoFileName, photoUrls, type AlbumBackend, type PhotoVariant } from './backend';
import type { Album, AlbumPhoto } from './types';

const TABLE = 'albums';
const BUCKET = 'albums';
/** Las fotos no cambian nunca de contenido (cada subida lleva un id nuevo): caché de un año. */
const ONE_YEAR_SECONDS = '31536000';

type AlbumRow = { data: Album };

export function createSupabaseStore(client: SupabaseClient, bucket = BUCKET): AlbumBackend {
  const files = () => client.storage.from(bucket);

  /** Ruta dentro del bucket a partir de la URL pública (…/albums/<slug>/<archivo>); null si no es del bucket. */
  const pathOf = (url: string) => {
    const marker = `/${bucket}/`;
    const i = url.indexOf(marker);
    return i >= 0 ? url.slice(i + marker.length) || null : null;
  };

  // Los errores al borrar archivos se ignoran: un archivo huérfano no rompe nada.
  const removeFiles = async (photos: AlbumPhoto[]) => {
    const paths = photos.flatMap(photoUrls).map(pathOf).filter((p): p is string => Boolean(p));
    if (paths.length) await files().remove(paths);
  };

  const upload = async (path: string, body: Buffer) => {
    const { error } = await files().upload(path, body, { contentType: 'image/jpeg', upsert: true, cacheControl: ONE_YEAR_SECONDS });
    if (error) throw error;
    return files().getPublicUrl(path).data.publicUrl;
  };

  const list = async (): Promise<Album[]> => {
    const { data, error } = await client.from(TABLE).select('data').order('sort');
    if (error) throw error;
    return ((data ?? []) as AlbumRow[]).map((r) => r.data);
  };

  return {
    kind: 'supabase',

    list,

    async save(album) {
      const { error } = await client.from(TABLE).upsert(
        { id: album.id, slug: album.slug, sort: album.sort, published: album.published, data: album, updated_at: album.updatedAt },
        { onConflict: 'id' },
      );
      if (error) throw error;
    },

    // Primero la fila y después los archivos: si borrar la fila falla, el álbum sigue entero.
    async remove(id) {
      const album = (await list()).find((a) => a.id === id);
      const { error } = await client.from(TABLE).delete().eq('id', id);
      if (error) throw error;
      if (album) await removeFiles(album.photos);
    },

    async storePhoto({ albumSlug, id, large, mid, thumb, width, height }) {
      const put = (variant: PhotoVariant, data: Buffer) => upload(`${albumSlug}/${photoFileName(id, variant)}`, data);
      const src = await put('large', large);
      const thumbUrl = await put('thumb', thumb);
      const midUrl = mid ? await put('mid', mid) : undefined;
      return { id, src, thumb: thumbUrl, mid: midUrl, w: width, h: height };
    },

    removePhotoFiles: (photo) => removeFiles([photo]),
  };
}
