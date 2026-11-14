// Lista pública de álbumes publicados (la rejilla de la home la pide al cargar).
import type { APIRoute } from 'astro';
import { publishedAlbums } from '../../lib/albums/store';
import { cover, localized } from '../../lib/albums/types';
import { isLang, DEFAULT_LANG } from '../../i18n';
import { json, CDN_SHORT_CACHE } from '../../lib/http';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const param = url.searchParams.get('lang');
  const lang = isLang(param) ? param : DEFAULT_LANG;
  try {
    const albums = (await publishedAlbums()).map((a) => {
      const c = cover(a)!;
      const l = localized(a, lang);
      return { slug: a.slug, title: l.title, category: a.category, location: l.location, date: l.date, count: a.photos.length, cover: { src: c.src, mid: c.mid, thumb: c.thumb, w: c.w, h: c.h } };
    });
    return json({ albums }, 200, CDN_SHORT_CACHE);
  } catch (e) {
    return json({ albums: [], error: (e as Error).message }, 500);
  }
};
