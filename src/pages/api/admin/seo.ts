// Informe SEO de todas las páginas para /admin/seo (requiere el token de /api/admin/login).
import type { APIRoute } from 'astro';
import { isAdmin } from '../../../lib/albums/auth';
import { serverError, unauthorized } from '../../../lib/albums/api';
import { buildSeoReport } from '../../../lib/seo/report';
import { json } from '../../../lib/http';

export const prerender = false;

export const GET: APIRoute = async ({ request }) => {
  if (!isAdmin(request)) return unauthorized();
  try {
    return json(await buildSeoReport(), 200, { 'Cache-Control': 'private, no-store' });
  } catch (e) {
    return serverError(e);
  }
};
