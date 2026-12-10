// Un álbum publicado con todas sus fotos. La página de álbum lo pide al llegar al final de lo que se ve, para
// pintar debajo el siguiente (src/scripts/album.ts); `pageTitle` es el título de la pestaña mientras se mira y
// `cover`, la posición de su portada (la foto que lo representa si se guarda entero en la preselección).
import type { APIRoute } from 'astro';
import { requestLang, serverError } from '../../../lib/albums/api';
import { getAlbum } from '../../../lib/albums/store';
import { cover, isLive, localized, photoAlt } from '../../../lib/albums/types';
import { albumSnippet } from '../../../lib/seo/album';
import { json, CDN_SHORT_CACHE } from '../../../lib/http';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const lang = requestLang(url);
  try {
    const album = await getAlbum(params.slug ?? '');
    if (!album || !isLive(album)) return json({ error: 'Not found' }, 404);
    const l = localized(album, lang);
    const photos = album.photos.map((p, i) => ({ src: p.src, thumb: p.thumb, ...(p.mid ? { mid: p.mid } : {}), w: p.w, h: p.h, alt: photoAlt(album, lang, i) }));
    const pageTitle = albumSnippet(album, lang).title;
    const coverIndex = Math.max(0, album.photos.indexOf(cover(album)!));
    return json({ slug: album.slug, title: l.title, pageTitle, category: album.category, location: l.location, date: l.date, cover: coverIndex, photos }, 200, CDN_SHORT_CACHE);
  } catch (e) {
    return serverError(e);
  }
};
