// Acceso al panel escondido: una contraseña (ADMIN_PASSWORD) → token firmado (HMAC) válido 12 h.
import { createHmac, timingSafeEqual } from 'node:crypto';

const password = () => import.meta.env.ADMIN_PASSWORD || (import.meta.env.DEV ? 'admin' : '');
const secret = () => `mk-admin:${password()}`;
const TTL = 12 * 60 * 60 * 1000;

export const adminConfigured = () => Boolean(password());

const sign = (exp: number) => createHmac('sha256', secret()).update(String(exp)).digest('hex');

export function login(candidate: string): string | null {
  const pw = password();
  if (!pw) return null;
  const a = Buffer.from(candidate), b = Buffer.from(pw);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  const exp = Date.now() + TTL;
  return `${exp}.${sign(exp)}`;
}

export function verify(token: string | null | undefined): boolean {
  if (!token || !password()) return false;
  const [expStr, sig] = token.split('.');
  const exp = Number(expStr);
  if (!exp || exp < Date.now() || !sig) return false;
  const good = sign(exp);
  return sig.length === good.length && timingSafeEqual(Buffer.from(sig), Buffer.from(good));
}

export const bearer = (request: Request) => request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? null;
