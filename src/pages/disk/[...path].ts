// Galerías de clientes en Wfolio: los enlaces que Maria ya ha enviado (mariakokulina.com/disk/<galería>)
// siguen funcionando con la web nueva. Cualquier /disk/… va, con sus ?parámetros, a la misma ruta en Wfolio,
// así que una sola regla cubre las galerías que ya existen y las que se creen después.
// Es la regla del .htaccess de la web anterior: RewriteRule ^disk/(.*)$ <Wfolio>/disk/$1 [R=301,NE,QSA].
// (Un `redirects` de astro.config no sirve: el adaptador de Vercel no copia el [...path] a un dominio externo.)
import type { APIRoute } from 'astro';
import { CDN_HOUR_CACHE } from '../../lib/http';

export const prerender = false;

/** Dominio de las galerías de clientes en Wfolio. */
export const WFOLIO_ORIGIN = 'https://mariakokulina.wfolio.pro';

/** La misma ruta (tal como llega, sin decodificar) y los mismos parámetros, en Wfolio. */
export const wfolioUrl = (url: URL): string => `${WFOLIO_ORIGIN}${url.pathname}${url.search}`;

/** 301 permanente; el CDN de Vercel lo guarda, así que casi nunca llega a ejecutarse esta función. */
export const ALL: APIRoute = ({ url }) =>
  new Response(null, { status: 301, headers: { Location: wfolioUrl(url), ...CDN_HOUR_CACHE } });
