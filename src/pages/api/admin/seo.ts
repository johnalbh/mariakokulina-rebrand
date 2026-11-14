// Informe SEO de todas las páginas para /admin/seo (requiere el token de /api/admin/login).
import type { APIRoute } from 'astro';
import { verify, bearer } from '../../../lib/albums/auth';
import { buildSeoReport } from '../../../lib/seo/report';
import { json } from '../../../lib/http';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  if (!verify(bearer(request))) return json({ error: 'No autorizado' }, 401);
  try {
    return json(await buildSeoReport(), 200, { 'Cache-Control': 'private, no-store' });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
};
