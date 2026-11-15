// Utilidades HTTP: respuestas de las rutas /api/* y datos JSON incrustados en las páginas.

/** Respuesta JSON (con cabeceras extra opcionales, p. ej. Cache-Control). */
export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/** Caché en el CDN de Vercel: 1 min fresco + 5 min sirviendo la copia anterior mientras se renueva. */
export const CDN_SHORT_CACHE = { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' };

/** Caché en el CDN de Vercel: 1 h fresco + 1 día sirviendo la copia anterior (sitemap). */
export const CDN_HOUR_CACHE = { 'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=86400' };

/** Dominio público de la web (mismo valor que SITE_URL en src/lib/seo/urls.ts). */
const CANONICAL_ORIGIN = 'https://mariakokulina.com';
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Origen al que llegó la petición: el host que reenvía Vercel o, sin proxy (astro dev), el de la URL. */
function serverOrigin(request: Request): string {
  const host = request.headers.get('x-forwarded-host');
  const proto = request.headers.get('x-forwarded-proto') ?? 'https';
  return host ? `${proto}://${host}` : new URL(request.url).origin;
}

/** «https://x.com» → URL, o null si la cabecera no es un origen válido (p. ej. «null»). */
function parseOrigin(value: string | null): URL | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.origin === value && (url.protocol === 'https:' || url.protocol === 'http:') ? url : null;
  } catch {
    return null;
  }
}

/**
 * Origen público de la petición, para construir URLs de vuelta (p. ej. success_url de Stripe).
 * Sale del host al que llegó la petición (en Vercel `request.url` lleva un host interno, por eso se usa
 * x-forwarded-host). La cabecera Origin la pone el cliente y se puede falsear: solo se acepta si es ese mismo
 * host (producción o una preview de Vercel), el dominio canónico o, en local, localhost/127.0.0.1.
 * Si no, se ignora (así nadie puede hacer que el pago vuelva a su propio dominio).
 */
export function publicOrigin(request: Request): string {
  const server = serverOrigin(request);
  const claimed = parseOrigin(request.headers.get('origin'));
  if (!claimed) return server;
  const local = (origin: string) => LOCAL_HOSTS.has(new URL(origin).hostname);
  const trusted = claimed.origin === server || claimed.origin === CANONICAL_ORIGIN || (local(claimed.origin) && local(server));
  return trusted ? claimed.origin : server;
}

/**
 * JSON para incrustar dentro de un <script> (JSON-LD, datos de página): igual que JSON.stringify pero con
 * `<` escapado con su secuencia JSON (barra invertida + u003c): un texto del CMS o de un álbum con «</script>»
 * o «<!--» no puede cerrar la etiqueta ni inyectar HTML. JSON.parse devuelve exactamente los mismos datos.
 */
export const scriptJson = (data: unknown) => JSON.stringify(data ?? null).replace(/</g, '\\u003c');
