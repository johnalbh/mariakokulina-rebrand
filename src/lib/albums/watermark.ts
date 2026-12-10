// Firma de Maria en la versión grande de cada foto (1600 px, la del visor): el corazón y su nombre del logo,
// en blanco translúcido con una sombra suave, en la esquina inferior derecha. Es lo único que protege de verdad
// una foto descargada o capturada. Las versiones intermedia y miniatura (rejillas) quedan limpias.
// No cambia nada de la foto: ni medidas, ni recorte, ni color (solo se pinta la firma encima).
// La usan src/lib/albums/images.ts (subidas del panel), scripts/import-album.mjs y scripts/watermark-photos.mjs.
// Sin imports relativos salvo el de la firma con su extensión .ts: los scripts la importan con Node directamente.
import sharp, { type OutputInfo, type OverlayOptions, type Sharp } from 'sharp';
import { MARK_PATHS, MARK_VIEWBOX } from './watermark-mark.ts';

/** Marca en el EXIF (ImageDescription) de una foto ya firmada: así nunca se firma dos veces. */
export const WATERMARK_TAG = 'mk-watermark-v1';

/** Datos de autoría que se graban en el EXIF de la foto firmada (texto ASCII: libvips cambia «©» y «·» por otros signos). */
export const WATERMARK_EXIF = {
  IFD0: {
    Copyright: '(c) Maria Kokulina - mariakokulina.com',
    Artist: 'Maria Kokulina',
    ImageDescription: WATERMARK_TAG,
  },
};

/** JPEG de la versión grande (el mismo que usaba images.ts). */
export const LARGE_JPEG = { quality: 82, mozjpeg: true, progressive: true } as const;

/** Medidas de la firma, en proporción al lado corto de la foto (igual en horizontal y en vertical). */
const LOOK = {
  /** Ancho de la firma. */
  width: 0.24,
  /** Distancia a los bordes inferior y derecho. */
  margin: 0.035,
  /** Opacidad del blanco de la firma. */
  opacity: 0.6,
  /** Sombra: opacidad, difuminado y desplazamiento hacia abajo (estos dos, en proporción al alto de la firma). */
  shadowOpacity: 0.42,
  shadowBlur: 0.06,
  shadowDrop: 0.04,
} as const;

/** SVG de la firma de `width` × `height` px; `pad` px de aire alrededor (para que la sombra difuminada no se corte). */
function markSvg(width: number, height: number, color: string, opacity: number, pad = 0): Buffer {
  const unit = MARK_VIEWBOX.width / width; // unidades del logo por píxel
  const { x, y } = MARK_VIEWBOX;
  const viewBox = [x - pad * unit, y - pad * unit, MARK_VIEWBOX.width + 2 * pad * unit, MARK_VIEWBOX.height + 2 * pad * unit].join(' ');
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width + 2 * pad}" height="${height + 2 * pad}" viewBox="${viewBox}" color="${color}">` +
      `<g opacity="${opacity}">${MARK_PATHS}</g></svg>`,
  );
}

/** Capas para sharp.composite(): sombra difuminada + firma, en la esquina inferior derecha de una foto de width × height. */
export async function watermarkLayers(width: number, height: number): Promise<OverlayOptions[]> {
  const short = Math.min(width, height);
  const markW = Math.max(1, Math.round(short * LOOK.width));
  const markH = Math.max(1, Math.round((markW * MARK_VIEWBOX.height) / MARK_VIEWBOX.width));
  const margin = Math.round(short * LOOK.margin);
  const left = width - margin - markW;
  const top = height - margin - markH;

  const sigma = Math.max(0.5, markH * LOOK.shadowBlur);
  const pad = Math.ceil(sigma * 3);
  const drop = Math.round(markH * LOOK.shadowDrop);
  const shadow = await sharp(markSvg(markW, markH, '#000', LOOK.shadowOpacity, pad)).blur(sigma).png().toBuffer();
  const mark = await sharp(markSvg(markW, markH, '#fff', LOOK.opacity)).png().toBuffer();
  return [
    { input: shadow, left: Math.max(0, left - pad), top: Math.max(0, top - pad + drop) },
    { input: mark, left, top },
  ];
}

/**
 * JPEG firmado de lo que sale de `pipeline` (ya girado y reducido). La imagen se pasa en crudo para pintar la firma
 * a su tamaño exacto y codificarla una sola vez (sin doble compresión). Devuelve el JPEG y sus medidas.
 */
export async function stampedJpeg(pipeline: Sharp): Promise<{ data: Buffer; info: OutputInfo }> {
  const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });
  const raw = { width: info.width, height: info.height, channels: info.channels };
  return sharp(data, { raw })
    .composite(await watermarkLayers(info.width, info.height))
    .withExif(WATERMARK_EXIF)
    .jpeg(LARGE_JPEG)
    .toBuffer({ resolveWithObject: true });
}

/** ¿La foto ya lleva la firma? (marca WATERMARK_TAG en su EXIF). */
export async function isStamped(input: Buffer): Promise<boolean> {
  const { exif } = await sharp(input).metadata();
  return Boolean(exif?.includes(WATERMARK_TAG));
}

/** Firma una foto ya guardada (JPEG de la versión grande). Si ya estaba firmada la devuelve tal cual. */
export async function stamp(input: Buffer): Promise<Buffer> {
  if (await isStamped(input)) return input;
  return (await stampedJpeg(sharp(input).rotate())).data;
}
