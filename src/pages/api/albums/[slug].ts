// Un álbum publicado con todas sus fotos (lo usa el lightbox de la portada).
import type { APIRoute } from 'astro';
import { getAlbum } from '../../../lib/albums/store';
import { localized } from '../../../lib/albums/types';

export const prerender = false;

export const GET: APIRoute = async ({ params, url }) => {
  const lang = url.searchParams.get('lang') ?? 'es';
  const album = await getAlbum(params.slug ?? '');
  if (!album || !album.published || album.photos.length === 0) return new Response(JSON.stringify({ error: 'Not found' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
  const l = localized(album, lang);
  const photos = album.photos.map((p) => ({ src: p.src, thumb: p.thumb, w: p.w, h: p.h, alt: p.alt || l.title }));
  return new Response(JSON.stringify({ slug: album.slug, title: l.title, category: album.category, location: l.location, date: l.date, photos }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' } });
};
