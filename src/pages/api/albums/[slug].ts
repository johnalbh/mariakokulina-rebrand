// Un álbum publicado con todas sus fotos.
import type { APIRoute } from 'astro';
import { getAlbum } from '../../../lib/albums/store';
import { localized, photoAlt } from '../../../lib/albums/types';
import { isLang, DEFAULT_LANG } from '../../../i18n';
import { json, CDN_SHORT_CACHE } from '../../../lib/http';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const param = url.searchParams.get('lang');
  const lang = isLang(param) ? param : DEFAULT_LANG;
  const album = await getAlbum(params.slug ?? '');
  if (!album || !album.published || album.photos.length === 0) return json({ error: 'Not found' }, 404);
  const l = localized(album, lang);
  const photos = album.photos.map((p, i) => ({ src: p.src, thumb: p.thumb, w: p.w, h: p.h, alt: photoAlt(album, lang, i) }));
  return json({ slug: album.slug, title: l.title, category: album.category, location: l.location, date: l.date, photos }, 200, CDN_SHORT_CACHE);
};
