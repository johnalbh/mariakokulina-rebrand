import type { APIRoute } from 'astro';
import { login, adminConfigured, verify, bearer } from '../../../lib/albums/auth';
import { backend, canWrite } from '../../../lib/albums/store';

export const prerender = false;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

/** Estado del panel (¿hay contraseña?, ¿qué almacén?, ¿token válido?). */
export const GET: APIRoute = async ({ request }) =>
  json({ configured: adminConfigured(), backend: backend(), canWrite: canWrite(), authed: verify(bearer(request)) });

export const POST: APIRoute = async ({ request }) => {
  const body = (await request.json().catch(() => ({}))) as { password?: string };
  const token = login(body.password ?? '');
  if (!token) return json({ error: 'Contraseña incorrecta' }, 401);
  return json({ token });
};
