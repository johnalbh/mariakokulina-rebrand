// Lista pública de álbumes publicados (la rejilla de la home la pide al cargar, ver src/scripts/home.ts).
import type { APIRoute } from 'astro';
import type { Lang } from '../../i18n';
import { errorMessage, requestLang } from '../../lib/albums/api';
import { publishedAlbums } from '../../lib/albums/store';
import { albumTile, localized, type Album } from '../../lib/albums/types';
import { json, CDN_SHORT_CACHE } from '../../lib/http';

export const prerender = false;

const summary = (a: Album, lang: Lang) => {
  const { slug, title, loc, count, src, mid, thumb, w, h, fy } = albumTile(a, lang);
  return { slug, title, category: a.category, location: loc, date: localized(a, lang).date, count, cover: { src, mid, thumb, w, h, fy } };
};

export const GET: APIRoute = async ({ url }) => {
  const lang = requestLang(url);
  try {
    const albums = (await publishedAlbums()).map((a) => summary(a, lang));
    return json({ albums }, 200, CDN_SHORT_CACHE);
  } catch (e) {
    return json({ albums: [], error: errorMessage(e) }, 500);
  }
};
