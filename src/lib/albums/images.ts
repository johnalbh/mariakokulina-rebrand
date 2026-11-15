// Versiones de una foto subida desde el panel: grande (visor) · intermedia (rejillas 2×) · miniatura.
// Solo se gira según el EXIF, se reduce (nunca se amplía) y se recomprime: sin filtros ni ajustes de color.
import sharp from 'sharp';
import { PHOTO_SIZES } from './types';

export interface PhotoVersions { large: Buffer; mid: Buffer; thumb: Buffer; width: number; height: number }

const inside = (side: number) => ({ width: side, height: side, fit: 'inside' as const, withoutEnlargement: true });

const JPEG = {
  large: { quality: 82, mozjpeg: true, progressive: true },
  mid: { quality: 80, mozjpeg: true, progressive: true },
  thumb: { quality: 74, mozjpeg: true },
};

export async function resizePhoto(input: Buffer): Promise<PhotoVersions> {
  const base = sharp(input).rotate();
  const large = await base.clone().resize(inside(PHOTO_SIZES.large)).jpeg(JPEG.large).toBuffer({ resolveWithObject: true });
  const mid = await base.clone().resize(inside(PHOTO_SIZES.mid)).jpeg(JPEG.mid).toBuffer();
  const thumb = await base.clone().resize(inside(PHOTO_SIZES.thumb)).jpeg(JPEG.thumb).toBuffer();
  return { large: large.data, mid, thumb, width: large.info.width, height: large.info.height };
}

/** id corto de una foto nueva (único dentro del álbum a efectos prácticos). */
export const newPhotoId = () => crypto.randomUUID().slice(0, 8);
