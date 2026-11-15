// Subida de una foto a un álbum: redimensiona (1600 px grande + 960 px intermedio + 480 px miniatura), guarda y devuelve la foto.
import type { APIRoute } from 'astro';
import { isAdmin } from '../../../lib/albums/auth';
import { readOnly, serverError, unauthorized } from '../../../lib/albums/api';
import { newPhotoId, resizePhoto } from '../../../lib/albums/images';
import { storePhoto, canWrite } from '../../../lib/albums/store';
import { slugify } from '../../../lib/albums/types';
import { json } from '../../../lib/http';

export const prerender = false;

export const POST: APIRoute = async ({ request }) => {
  if (!isAdmin(request)) return unauthorized();
  if (!canWrite()) return readOnly();
  try {
    const form = await request.formData().catch(() => null);
    const file = form?.get('file');
    if (!(file instanceof File)) return json({ error: 'Falta el archivo' }, 400);
    const albumSlug = slugify(String(form?.get('albumSlug') ?? ''));
    const versions = await resizePhoto(Buffer.from(await file.arrayBuffer()));
    const photo = await storePhoto({ albumSlug, id: newPhotoId(), ...versions });
    return json({ photo });
  } catch (e) {
    return serverError(e);
  }
};
