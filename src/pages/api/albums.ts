// Lista pública de álbumes publicados (la portada del home la refresca al cargar).
import type { APIRoute } from 'astro';
import { publishedAlbums } from '../../lib/albums/store';
import { cover, localized } from '../../lib/albums/types';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const lang = url.searchParams.get('lang') ?? 'es';
  try {
    const albums = await publishedAlbums();
    const list = albums.map((a) => {
      const c = cover(a)!;
      const l = localized(a, lang);
      return { slug: a.slug, title: l.title, category: a.category, location: l.location, date: l.date, count: a.photos.length, cover: { src: c.src, thumb: c.thumb, w: c.w, h: c.h } };
    });
    return new Response(JSON.stringify({ albums: list }), { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' } });
  } catch (e) {
    return new Response(JSON.stringify({ albums: [], error: (e as Error).message }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
};
