// /sitemap.xml generado en cada petición (cacheado 1 h en el CDN):
//   · páginas fijas y de ciudad (content/cities) en los tres idiomas, con hreflang
//   · cada álbum publicado (lo nuevo de /admin entra solo), con sus fotos como <image:image>
//     para Google Imágenes y la fecha de la última edición
import type { APIRoute } from 'astro';
import { LANGS } from '../i18n';
import { cities } from '../lib/cms';
import { publishedAlbums } from '../lib/albums/store';
import { localized, photoAlt } from '../lib/albums/types';
import { alternates, pageUrl, absoluteUrl } from '../lib/seo/urls';

export const prerender = false;

/** Rutas bajo /<lang>/ que existen en los tres idiomas. */
const STATIC_PATHS = ['', 'bodas', 'reservar'];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!);

interface Entry { path: string; lastmod?: string; images?: (lang: (typeof LANGS)[number]) => { loc: string; caption: string }[] }

const urlBlock = (e: Entry) =>
  LANGS.map((lang) => [
    '  <url>',
    `    <loc>${esc(pageUrl(lang, e.path))}</loc>`,
    e.lastmod ? `    <lastmod>${e.lastmod.slice(0, 10)}</lastmod>` : '',
    ...alternates(e.path).map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${esc(a.href)}"/>`),
    ...(e.images?.(lang) ?? []).map((img) => `    <image:image><image:loc>${esc(img.loc)}</image:loc><image:caption>${esc(img.caption)}</image:caption></image:image>`),
    '  </url>',
  ].filter(Boolean).join('\n')).join('\n');

export const GET: APIRoute = async () => {
  const entries: Entry[] = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...cities.map((c) => ({ path: `fotografa/${c.slug}` })),
  ];
  try {
    for (const album of await publishedAlbums()) {
      entries.push({
        path: `portafolio/${album.slug}`,
        lastmod: album.updatedAt,
        images: (lang) => album.photos.map((p, i) => ({ loc: absoluteUrl(p.src), caption: photoAlt(album, lang, i) || localized(album, lang).title })),
      });
    }
  } catch (e) {
    console.error('[sitemap] no se pudieron leer los álbumes', e);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.map(urlBlock).join('\n')}
  <url>
    <loc>${absoluteUrl('/retrit-po-retushi/')}</loc>
  </url>
</urlset>
`;
  return new Response(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' },
  });
};
