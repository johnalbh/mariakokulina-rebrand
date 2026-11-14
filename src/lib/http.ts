// Utilidades para las rutas /api/*.

/** Respuesta JSON (con cabeceras extra opcionales, p. ej. Cache-Control). */
export const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/** Caché en el CDN de Vercel: 1 min fresco + 5 min sirviendo la copia anterior mientras se renueva. */
export const CDN_SHORT_CACHE = { 'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300' };

/** Origen público de la petición (en Vercel `request.url` lleva un host interno). */
export function publicOrigin(request: Request): string {
  const host = request.headers.get('x-forwarded-host');
  const proto = request.headers.get('x-forwarded-proto') ?? 'https';
  return request.headers.get('origin') || (host ? `${proto}://${host}` : new URL(request.url).origin);
}
