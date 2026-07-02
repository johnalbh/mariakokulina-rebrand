// Genera public/sitemap.xml desde la lista de rutas multilingües.
// Ejecutar tras añadir/quitar páginas:  node scripts/gen-sitemap.mjs
import { writeFileSync } from 'node:fs';

const BASE = 'https://mariakokulina.com';
const LANGS = ['en', 'es', 'ru', 'uk'];

// Rutas bajo /[lang]/ (sin la barra inicial; '' = home)
const LOCALIZED_ROUTES = [
  '',
  'bodas',
  'reservar',
  'fotografa/malaga',
  'fotografa/marbella',
  'fotografa/mijas',
  'fotografa/benalmadena',
  'fotografa/nerja',
  'fotografa/ronda',
  'fotografa/cadiz',
];

// Rutas sin variantes de idioma
const SINGLE_ROUTES = ['retrit-po-retushi'];

const url = (lang, route) => `${BASE}/${lang}/${route ? `${route}/` : ''}`;

const localizedEntry = (route) =>
  LANGS.map((lang) => `  <url>
    <loc>${url(lang, route)}</loc>
${LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${url(l, route)}"/>`).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${url('en', route)}"/>
  </url>`).join('\n');

const singleEntry = (route) => `  <url>
    <loc>${BASE}/${route}/</loc>
  </url>`;

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${LOCALIZED_ROUTES.map(localizedEntry).join('\n')}
${SINGLE_ROUTES.map(singleEntry).join('\n')}
</urlset>
`;

writeFileSync('public/sitemap.xml', xml);
console.log(`✓ public/sitemap.xml — ${LOCALIZED_ROUTES.length * LANGS.length + SINGLE_ROUTES.length} URLs`);
