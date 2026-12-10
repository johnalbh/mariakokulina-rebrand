// Lado navegador de POST /api/checkout (islas de reserva): devuelve la URL a la que ir a pagar.
import { protectRequests } from '../botid/client';
import type { CheckoutRequest, CheckoutResponse } from './types';

export const CHECKOUT_ENDPOINT = '/api/checkout';

/** Lanza si la API falla o no responde JSON (p. ej. la página de error de Vercel en un 502/504). */
export async function requestCheckout(request: CheckoutRequest): Promise<string> {
  protectRequests(); // BotID: firma la petición
  const res = await fetch(CHECKOUT_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });
  const data = (await res.json().catch(() => null)) as Partial<CheckoutResponse> | null;
  if (res.ok && data && 'url' in data && data.url) return data.url;
  const reason = data && 'error' in data ? data.error : undefined;
  throw new Error(`[checkout] ${res.status} ${reason ?? res.statusText}`);
}
