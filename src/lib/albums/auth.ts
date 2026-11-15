// Acceso al panel escondido: una contraseña (ADMIN_PASSWORD) → token firmado (HMAC) válido 12 h.
// El token es `<caducidad en ms>.<firma>`. La firma usa la contraseña como clave: cambiarla cierra
// todas las sesiones abiertas. Lo usan /api/admin/* y el modo edición (/api/admin/content).
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Duración de una sesión del panel. */
export const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;
/** Contraseña de `astro dev` cuando no hay ADMIN_PASSWORD. */
const DEV_PASSWORD = 'admin';

const password = (): string => import.meta.env.ADMIN_PASSWORD || (import.meta.env.DEV ? DEV_PASSWORD : '');

const sign = (exp: number) => createHmac('sha256', `mk-admin:${password()}`).update(String(exp)).digest('hex');

/** Comparación en tiempo constante. Compara bytes, no caracteres: un texto no ASCII ocupa más
 *  bytes que caracteres y timingSafeEqual lanza si las longitudes en bytes no coinciden. */
const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

export const adminConfigured = () => Boolean(password());

/** Token nuevo si la contraseña es correcta; null si no lo es, no es texto o no hay contraseña configurada. */
export function login(candidate: unknown): string | null {
  const pw = password();
  if (!pw || typeof candidate !== 'string' || !safeEqual(candidate, pw)) return null;
  const exp = Date.now() + TOKEN_TTL_MS;
  return `${exp}.${sign(exp)}`;
}

export function verify(token: string | null | undefined): boolean {
  if (!token || !password()) return false;
  const [expStr, sig] = token.split('.');
  const exp = Number(expStr);
  if (!exp || exp < Date.now() || !sig) return false;
  return safeEqual(sig, sign(exp));
}

export const bearer = (request: Request) => request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null;

/** ¿La petición trae un token válido del panel? */
export const isAdmin = (request: Request) => verify(bearer(request));
