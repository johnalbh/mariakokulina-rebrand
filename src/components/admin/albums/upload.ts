// Preparación de las fotos en el navegador antes de subirlas a /api/admin/upload.

/** Subidas simultáneas (más rápido sin saturar el servidor). */
export const PARALLEL = 3;
/** Lado mayor con el que se envía la foto: el servidor guarda 1600 px, así que 2400 px sobra
 *  y mantiene cada envío muy por debajo del límite de 4,5 MB de Vercel. */
const SEND_MAX = 2400;

/**
 * Reduce la foto en el navegador antes de enviarla (las de cámara pesan 10–25 MB).
 * Solo redimensiona y recomprime en JPEG de alta calidad: sin filtros ni ajustes de color.
 * Si el navegador no puede leerla, se envía el archivo original.
 */
export async function shrinkForUpload(file: File): Promise<Blob> {
  if (file.size < 3_000_000 && file.type === 'image/jpeg') return file;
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
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.92));
    return blob ?? file;
  } catch {
    return file;
  }
}

export const isImage = (f: File) => f.type.startsWith('image/') || /\.(jpe?g|png|webp|heic|heif|tiff?)$/i.test(f.name);

/** Orden natural por nombre de archivo (IMG_2 antes que IMG_10), como en la carpeta. */
export const byName = (a: File, b: File) => a.name.localeCompare(b.name, undefined, { numeric: true });
