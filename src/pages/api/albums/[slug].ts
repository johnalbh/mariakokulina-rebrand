// Un álbum publicado con todas sus fotos.
import type { APIRoute } from 'astro';
import { requestLang, serverError } from '../../../lib/albums/api';
import { getAlbum } from '../../../lib/albums/store';
import { isLive, localized, photoAlt } from '../../../lib/albums/types';
import { json, CDN_SHORT_CACHE } from '../../../lib/http';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const lang = requestLang(url);
  try {
    const album = await getAlbum(params.slug ?? '');
    if (!album || !isLive(album)) return json({ error: 'Not found' }, 404);
    const l = localized(album, lang);
    const photos = album.photos.map((p, i) => ({ src: p.src, thumb: p.thumb, w: p.w, h: p.h, alt: photoAlt(album, lang, i) }));
    return json({ slug: album.slug, title: l.title, category: album.category, location: l.location, date: l.date, photos }, 200, CDN_SHORT_CACHE);
  } catch (e) {
    return serverError(e);
  }
};
