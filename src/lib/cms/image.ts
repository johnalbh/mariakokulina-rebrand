// Fotos subidas desde Keystatic (src/assets/cms/**): Astro genera los tamaños al publicar.
// Sin filtros ni retoques: solo se redimensiona. El LQIP es el fondo difuminado que se ve
// mientras carga (desaparece al cargar la foto real).
import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { join } from 'node:path';

const assets = import.meta.glob<{ default: ImageMetadata }>('/src/assets/cms/**/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}', { eager: true });

export interface CmsImage {
  src: string;
  srcset: string;
  width: number;
  height: number;
  /** style="" con el placeholder difuminado (o undefined). */
  lq?: string;
}

const lqCache = new Map<string, string | undefined>();

async function lqip(path: string): Promise<string | undefined> {
  if (lqCache.has(path)) return lqCache.get(path);
  let style: string | undefined;
  try {
    // Solo en la compilación: el archivo original está en el disco.
    const sharp = (await import('sharp')).default;
    const buf = await sharp(join(process.cwd(), path)).rotate().resize({ width: 20 }).blur(1.2).jpeg({ quality: 50 }).toBuffer();
    style = `background-image:url(data:image/jpeg;base64,${buf.toString('base64')});background-size:cover;background-position:center`;
  } catch {
    style = undefined;
  }
  lqCache.set(path, style);
  return style;
}

/**
 * Prepara una foto del CMS para <img>: src + srcset en los anchos pedidos (sin ampliar nunca
 * por encima del original) + medidas + placeholder.
 */
export async function cmsImage(path: string | null | undefined, widths: number[] = [480, 960, 1600]): Promise<CmsImage | null> {
  if (!path) return null;
  const meta = assets[path]?.default;
  if (!meta) {
    console.warn(`[cms] Imagen no encontrada: ${path}`);
    return null;
  }
  const ws = [...new Set([...widths.filter((w) => w < meta.width), Math.min(meta.width, Math.max(...widths))])].sort((a, b) => a - b);
  const img = await getImage({ src: meta, widths: ws, quality: 82 });
  const mid = ws.find((w) => w >= 900) ?? ws[ws.length - 1];
  const fallback = await getImage({ src: meta, width: mid, quality: 82 });
  // `src` = tamaño medio (navegadores sin srcset); el navegador elige del srcset según `sizes`.
  return { src: fallback.src, srcset: img.srcSet.attribute, width: meta.width, height: meta.height, lq: await lqip(path) };
}

/** Una única versión de la foto a un ancho dado (og:image, lightbox, miniaturas). */
export async function cmsImageAt(path: string | null | undefined, width = 1200, format: 'jpg' | 'webp' = 'webp'): Promise<{ src: string; width: number; height: number } | undefined> {
  if (!path) return undefined;
  const meta = assets[path]?.default;
  if (!meta) return undefined;
  const w = Math.min(width, meta.width);
  const out = await getImage({ src: meta, width: w, format, quality: 82 });
  return { src: out.src, width: w, height: Math.round((meta.height * w) / meta.width) };
}

/** Imagen para compartir (og:image / JSON-LD): JPG de 1200 px, el formato que aceptan todas las redes. */
export const cmsShareImage = (path: string | null | undefined) => cmsImageAt(path, 1200, 'jpg');
