// Entrada al panel: estado (GET) y contraseña → token (POST).
import type { APIRoute } from 'astro';
import { login, adminConfigured, isAdmin } from '../../../lib/albums/auth';
import { backend, canWrite } from '../../../lib/albums/store';
import { isBot } from '../../../lib/botid/check';
import { json } from '../../../lib/http';

export const prerender = false;

/** Pausa tras una contraseña incorrecta: frena los intentos a ciegas (ese token también guarda
 *  textos en el repositorio desde el modo edición). */
const FAILED_LOGIN_DELAY_MS = 1000;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Estado del panel (¿hay contraseña?, ¿qué almacén?, ¿token válido?). */
export const GET: APIRoute = async ({ request }) =>
  json({ configured: adminConfigured(), backend: backend(), canWrite: canWrite(), authed: isAdmin(request) });

export const POST: APIRoute = async ({ request }) => {
  if (await isBot()) return json({ error: 'Acceso denegado' }, 403); // BotID: ni se mira la contraseña
  const body: unknown = await request.json().catch(() => null);
  const password = body && typeof body === 'object' ? (body as { password?: unknown }).password : undefined;
  const token = login(password);
  if (!token) {
    await sleep(FAILED_LOGIN_DELAY_MS);
    return json({ error: 'Contraseña incorrecta' }, 401);
  }
  return json({ token });
};
