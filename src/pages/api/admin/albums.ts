// CRUD de álbumes para el panel escondido. Requiere el token de /api/admin/login.
import type { APIRoute } from 'astro';
import { isAdmin } from '../../../lib/albums/auth';
import { READ_ONLY_SETUP, readOnly, serverError, unauthorized } from '../../../lib/albums/api';
import { InvalidAlbum, normalizeAlbum } from '../../../lib/albums/normalize';
import { listAlbums, saveAlbum, deleteAlbum, removePhotoFiles, canWrite } from '../../../lib/albums/store';
import { json } from '../../../lib/http';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  if (!isAdmin(request)) return unauthorized();
  try {
    return json({ albums: await listAlbums() });
  } catch (e) {
    return serverError(e);
  }
};

export const POST: APIRoute = async ({ request }) => {
  if (!isAdmin(request)) return unauthorized();
  if (!canWrite()) return readOnly(READ_ONLY_SETUP);
  try {
    const body = (await request.json().catch(() => null)) as { album?: unknown } | null;
    const { album, removed } = normalizeAlbum(body?.album, await listAlbums());
    const saved = await saveAlbum(album);
    // Los archivos de las fotos quitadas se borran después de guardar: si el guardado falla,
    // el álbum sigue apuntando a fotos que existen. Un fallo aquí solo deja archivos huérfanos.
    await Promise.all(removed.map(removePhotoFiles)).catch((e) => console.error('[albums] no se pudieron borrar fotos quitadas', e));
    return json({ album: saved });
  } catch (e) {
    if (e instanceof InvalidAlbum) return json({ error: e.message }, 400);
    return serverError(e);
  }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  if (!isAdmin(request)) return unauthorized();
  if (!canWrite()) return readOnly();
  const id = url.searchParams.get('id');
  if (!id) return json({ error: 'Falta id' }, 400);
  try {
    await deleteAlbum(id);
    return json({ ok: true });
  } catch (e) {
    return serverError(e);
  }
};
