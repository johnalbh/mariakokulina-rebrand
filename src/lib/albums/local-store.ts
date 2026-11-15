// Almacén local (desarrollo sin Supabase): <root>/src/data/albums.json + <root>/public/photos/albums/<slug>/.
// En la web la raíz es process.cwd() (ver store.ts); los tests pasan una carpeta temporal.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { photoFileName, photoUrls, type AlbumBackend, type PhotoVariant } from './backend';
import type { Album, AlbumPhoto } from './types';

/** Prefijo de las URLs públicas de las fotos guardadas en local. Lo demás (p. ej. /photos/portfolio/ de demo) no se borra nunca. */
const PUBLIC_PREFIX = '/photos/albums/';
/** Una carpeta de álbum válida: sin barras ni puntos (nunca vacía: borraría todas). */
const SAFE_SLUG = /^[a-z0-9-]+$/;

export function createLocalStore(root: string): AlbumBackend {
  const jsonFile = resolve(root, 'src/data/albums.json');
  const publicDir = resolve(root, 'public');
  const photosDir = resolve(publicDir, 'photos/albums');

  // Si el archivo no existe aún, no hay álbumes. Si existe pero está roto (p. ej. un conflicto de git),
  // se lanza el error: tratarlo como vacío haría que el siguiente guardado borrase todos los álbumes.
  const read = (): Album[] => {
    let raw: string;
    try {
      raw = readFileSync(jsonFile, 'utf8');
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw e;
    }
    const albums: unknown = JSON.parse(raw);
    if (!Array.isArray(albums)) throw new Error(`${jsonFile} no contiene una lista de álbumes`);
    return albums as Album[];
  };
  const write = (albums: Album[]) => writeFileSync(jsonFile, JSON.stringify(albums, null, 2));

  /** Archivo en disco de una URL pública; null si no es de public/photos/albums/ (o intenta salirse con «..»). */
  const fileOf = (url: string) => {
    if (!url.startsWith(PUBLIC_PREFIX)) return null;
    const file = resolve(publicDir, `.${url}`);
    return file.startsWith(photosDir + sep) ? file : null;
  };

  const removeFiles = (photo: AlbumPhoto) => {
    for (const url of photoUrls(photo)) {
      const file = fileOf(url);
      if (file) rmSync(file, { force: true });
    }
  };

  return {
    kind: 'local',

    list: async () => read(),

    async save(album) {
      const all = read();
      const i = all.findIndex((a) => a.id === album.id);
      if (i >= 0) all[i] = album; else all.push(album);
      write(all);
    },

    async remove(id) {
      const all = read();
      const album = all.find((a) => a.id === id);
      write(all.filter((a) => a.id !== id));
      if (!album) return;
      // Foto a foto: si se cambió la dirección del álbum, sus primeras fotos siguen en la carpeta antigua.
      album.photos.forEach(removeFiles);
      if (SAFE_SLUG.test(album.slug)) rmSync(join(photosDir, album.slug), { recursive: true, force: true });
    },

    async storePhoto({ albumSlug, id, large, mid, thumb, width, height }) {
      const dir = join(photosDir, albumSlug);
      mkdirSync(dir, { recursive: true });
      const put = (variant: PhotoVariant, data: Buffer) => {
        writeFileSync(join(dir, photoFileName(id, variant)), data);
        return `${PUBLIC_PREFIX}${albumSlug}/${photoFileName(id, variant)}`;
      };
      const src = put('large', large);
      const thumbUrl = put('thumb', thumb);
      return { id, src, thumb: thumbUrl, mid: mid ? put('mid', mid) : undefined, w: width, h: height };
    },

    removePhotoFiles: async (photo) => removeFiles(photo),
  };
}
