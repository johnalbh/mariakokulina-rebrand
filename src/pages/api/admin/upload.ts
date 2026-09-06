// Subida de una foto a un álbum: redimensiona (1600 px grande + 960 px intermedio + 480 px miniatura), guarda y devuelve la foto.
import type { APIRoute } from 'astro';
import sharp from 'sharp';
import { verify, bearer } from '../../../lib/albums/auth';
import { storePhoto, canWrite } from '../../../lib/albums/store';
import { slugify } from '../../../lib/albums/types';

export const prerender = false;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  if (!verify(bearer(request))) return json({ error: 'No autorizado' }, 401);
  if (!canWrite()) return json({ error: 'Almacén de solo lectura: configura Supabase.' }, 503);
  try {
    const form = await request.formData();
    const file = form.get('file');
    const albumSlug = slugify(String(form.get('albumSlug') ?? 'album'));
    if (!(file instanceof File)) return json({ error: 'Falta el archivo' }, 400);
    const input = Buffer.from(await file.arrayBuffer());
    const id = crypto.randomUUID().slice(0, 8);
    const base = sharp(input).rotate();
    const large = await base.clone().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true, progressive: true }).toBuffer({ resolveWithObject: true });
    const mid = await base.clone().resize({ width: 960, height: 960, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true, progressive: true }).toBuffer();
    const thumb = await base.clone().resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 74, mozjpeg: true }).toBuffer();
    const photo = await storePhoto(albumSlug, id, large.data, thumb, large.info.width, large.info.height, mid);
    return json({ photo });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
};
