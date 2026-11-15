// Preparación y envío de las fotos desde el navegador a /api/admin/upload.
import type { AlbumPhoto } from '../../../lib/albums/types';
import type { AdminApi } from '../useAdminSession';

/** Subidas simultáneas (más rápido sin saturar el servidor). */
export const PARALLEL = 3;
/** Lado mayor con el que se envía la foto: el servidor guarda 1600 px, así que 2400 px sobra
 *  y mantiene cada envío muy por debajo del límite de 4,5 MB de Vercel. */
const SEND_MAX = 2400;
/** Por debajo de este peso, un JPEG se envía tal cual. */
const SEND_AS_IS_BYTES = 3_000_000;
const JPEG_QUALITY = 0.92;

/**
 * Reduce la foto en el navegador antes de enviarla (las de cámara pesan 10–25 MB).
 * Solo redimensiona y recomprime en JPEG de alta calidad: sin filtros ni ajustes de color.
 * Si el navegador no puede leerla, se envía el archivo original.
 */
export async function shrinkForUpload(file: File): Promise<Blob> {
  if (file.size < SEND_AS_IS_BYTES && file.type === 'image/jpeg') return file;
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, SEND_MAX / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * scale), h = Math.round(bmp.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', JPEG_QUALITY));
    return blob ?? file;
  } catch {
    return file;
  }
}

export const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f.name);

/** Formatos que el navegador no sabe mostrar: sin miniatura mientras suben (se ve el nombre). */
export const hasPreview = (f: File) => !/\.(heic|heif|tiff?)$/i.test(f.name);

/** Orden natural por nombre de archivo (IMG_2 antes que IMG_10), como en la carpeta. */
export const byName = (a: File, b: File) => a.name.localeCompare(b.name, undefined, { numeric: true });

/** Envía una foto (ya reducida) al álbum `albumSlug` y devuelve la foto guardada. */
export async function sendPhoto(api: AdminApi, albumSlug: string, file: File): Promise<AlbumPhoto> {
  const body = await shrinkForUpload(file);
  const fd = new FormData();
  fd.append('file', body, file.name.replace(/\.[^.]+$/, '') + '.jpg');
  fd.append('albumSlug', albumSlug);
  return (await api<{ photo: AlbumPhoto }>('/api/admin/upload', { method: 'POST', body: fd })).photo;
}

export type UploadState = 'waiting' | 'uploading' | 'done' | 'error';

/**
 * Sube `files` de PARALLEL en PARALLEL. Avisa de cada cambio de estado y devuelve, en el orden
 * de `files`, la foto subida o null si esa falló (un fallo no detiene las demás).
 */
export async function uploadAll<T>(
  files: File[],
  send: (file: File) => Promise<T>,
  onState: (index: number, state: UploadState) => void,
  parallel = PARALLEL,
): Promise<(T | null)[]> {
  const results: (T | null)[] = new Array(files.length).fill(null);
  let next = 0;
  const worker = async () => {
    while (next < files.length) {
      const k = next++;
      onState(k, 'uploading');
      try {
        results[k] = await send(files[k]);
        onState(k, 'done');
      } catch {
        onState(k, 'error');
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, files.length) }, worker));
  return results;
}
