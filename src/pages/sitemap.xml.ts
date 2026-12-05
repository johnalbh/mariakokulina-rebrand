// /sitemap.xml generado en cada petición (cacheado 1 h en el CDN):
//   · páginas fijas y de ciudad (content/cities) en los tres idiomas, con hreflang
//   · cada álbum publicado (lo nuevo de /admin entra solo), con sus fotos como <image:image>
//     para Google Imágenes y la fecha de la última edición
//   · páginas independientes sin versión por idioma (landing del retiro)
import type { APIRoute } from 'astro';
import { LANGS, type Lang } from '../i18n';
import { cities, SHOW_PRICES } from '../lib/cms';
import { publishedAlbums } from '../lib/albums/store';
import { localized, photoAlt, type Album } from '../lib/albums/types';
import { CDN_HOUR_CACHE } from '../lib/http';
import { albumPath } from '../lib/seo/album';
import { PATHS, alternates, pageUrl, absoluteUrl, standaloneUrl } from '../lib/seo/urls';

export const prerender = false;

/** Rutas bajo /<lang>/ que existen en los tres idiomas. */
// Sin precios la reserva online no se enlaza desde la web: tampoco va al sitemap.
const STATIC_PATHS = SHOW_PRICES ? [PATHS.home, PATHS.weddings, PATHS.booking] : [PATHS.home, PATHS.weddings];
/** Páginas fuera de /<lang>/ (sin hreflang). */
const STANDALONE_PATHS = ['retrit-po-retushi'];

const XML_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
const xmlEscape = (s: string) => s.replace(/[&<>"']/g, (c) => XML_ENTITIES[c]);

interface SitemapImage { loc: string; caption: string }
interface Entry { path: string; lastmod?: string; images?: (lang: Lang) => SitemapImage[] }

const albumEntry = (album: Album): Entry => ({
  path: albumPath(album),
  lastmod: album.updatedAt,
  images: (lang) => album.photos.map((p, i) => ({ loc: absoluteUrl(p.src), caption: photoAlt(album, lang, i) || localized(album, lang).title })),
});

/** Un <url> por idioma, cada uno con todas sus alternativas hreflang. */
const urlBlocks = (e: Entry) =>
  LANGS.map((lang) => [
    '  <url>',
    `    <loc>${xmlEscape(pageUrl(lang, e.path))}</loc>`,
    e.lastmod ? `    <lastmod>${e.lastmod.slice(0, 10)}</lastmod>` : '',
    ...alternates(e.path).map((a) => `    <xhtml:link rel="alternate" hreflang="${a.hreflang}" href="${xmlEscape(a.href)}"/>`),
    ...(e.images?.(lang) ?? []).map((img) => `    <image:image><image:loc>${xmlEscape(img.loc)}</image:loc><image:caption>${xmlEscape(img.caption)}</image:caption></image:image>`),
    '  </url>',
  ].filter(Boolean).join('\n')).join('\n');

const standaloneBlock = (path: string) => `  <url>\n    <loc>${xmlEscape(standaloneUrl(path))}</loc>\n  </url>`;

/** Álbumes publicados; si el almacén falla, el sitemap sale igual con el resto de páginas. */
async function albumEntries(): Promise<Entry[]> {
  try {
    return (await publishedAlbums()).map(albumEntry);
  } catch (e) {
    console.error('[sitemap] no se pudieron leer los álbumes', e);
    return [];
  }
}

export const GET: APIRoute = async () => {
  const entries: Entry[] = [
    ...STATIC_PATHS.map((path) => ({ path })),
    ...cities.map((c) => ({ path: PATHS.city(c.slug) })),
    ...(await albumEntries()),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${[...entries.map(urlBlocks), ...STANDALONE_PATHS.map(standaloneBlock)].join('\n')}
</urlset>
`;
  return new Response(xml, { headers: { 'Content-Type': 'application/xml; charset=utf-8', ...CDN_HOUR_CACHE } });
};
