// Petición del navegador a /api/checkout (fetch simulado).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CHECKOUT_ENDPOINT, requestCheckout } from '../../../src/lib/booking/checkoutClient';
import type { CheckoutRequest } from '../../../src/lib/booking/types';

const request: CheckoutRequest = {
  sessionSlug: 'familia',
  lang: 'es',
  client: { name: 'Ana', email: 'ana@example.com', phone_whatsapp: '+34600', channel: 'whatsapp', language: 'es' },
  answers: { people: '2' },
};

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('requestCheckout', () => {
  it('envía la reserva como JSON por POST y devuelve la URL de pago', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ url: 'https://pay.example/1', bookingId: 'b-1' }));
    await expect(requestCheckout(request)).resolves.toBe('https://pay.example/1');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe(CHECKOUT_ENDPOINT);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(init?.body))).toEqual(request);
  });

  it('lanza con el error de la API si responde 4xx/5xx', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Invalid email' }, 400));
    await expect(requestCheckout(request)).rejects.toThrow('400 Invalid email');
  });

  it('lanza si la respuesta es correcta pero no trae URL', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ bookingId: 'b-1' }));
    await expect(requestCheckout(request)).rejects.toThrow(/200/);
  });

  it('lanza un error propio si la respuesta no es JSON (página de error de Vercel)', async () => {
    fetchMock.mockResolvedValue(new Response('<!DOCTYPE html><h1>504</h1>', { status: 504, statusText: 'Gateway Timeout' }));
    await expect(requestCheckout(request)).rejects.toThrow('[checkout] 504 Gateway Timeout');
  });

  it('propaga el fallo de red', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(requestCheckout(request)).rejects.toThrow('Failed to fetch');
  });
});
