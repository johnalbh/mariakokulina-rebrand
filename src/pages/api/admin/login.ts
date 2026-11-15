import type { APIRoute } from 'astro';
import { login, adminConfigured, verify, bearer } from '../../../lib/albums/auth';
import { backend, canWrite } from '../../../lib/albums/store';
import { json } from '../../../lib/http';

export const prerender = false;

/** Estado del panel (¿hay contraseña?, ¿qué almacén?, ¿token válido?). */
export const GET: APIRoute = async ({ request }) =>
  json({ configured: adminConfigured(), backend: backend(), canWrite: canWrite(), authed: verify(bearer(request)) });

export const POST: APIRoute = async ({ request }) => {
  const body = (await request.json().catch(() => ({}))) as { password?: string };
  const token = login(body.password ?? '');
  if (!token) {
    // Frena los intentos a ciegas: ese token también guarda textos en el repositorio (modo edición).
    await new Promise((r) => setTimeout(r, 1000));
    return json({ error: 'Contraseña incorrecta' }, 401);
  }
  return json({ token });
};
