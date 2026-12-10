// Ayudantes de los tests E2E (Playwright). El servidor es el `astro dev` de playwright.config.ts: sin
// claves, así que Stripe va en modo simulado y los álbumes y textos están en el almacén local.
import { readFileSync } from 'node:fs';
import { expect, type APIRequestContext, type Locator, type Page, type TestInfo } from '@playwright/test';
import { load } from 'js-yaml';

export const LANGS = ['es', 'en', 'uk'] as const;
export type Lang = (typeof LANGS)[number];

/** Contraseña del panel en desarrollo: sin ADMIN_PASSWORD vale «admin» (src/lib/albums/auth.ts). */
export const DEV_PASSWORD = 'admin';
/** Clave del token del panel en sessionStorage (useAdminSession.tsx y el modo edición). */
export const TOKEN_KEY = 'mk-admin-token';

export const isMobile = (info: TestInfo) => info.project.name === 'mobile';

/** Ajustes → «Mostrar precios en la web» (content/settings.yaml): sin precios no hay reserva online con pago,
 *  /reservar lleva al formulario de consulta y la boda se reserva por WhatsApp. Los E2E siguen ese ajuste. */
export const SHOW_PRICES = (load(readFileSync('content/settings.yaml', 'utf8')) as { showPrices?: boolean }).showPrices === true;

/** Dos toques seguidos con el dedo en el centro de `target` (como en Instagram: guardan la foto). */
export async function doubleTap(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 3;
  await page.touchscreen.tap(x, y);
  await page.touchscreen.tap(x, y);
}

/** Las islas de React (reserva, paneles) solo responden a los clics una vez hidratadas (Astro quita `ssr`). */
export async function hydrated(page: Page) {
  await expect(page.locator('astro-island[ssr]')).toHaveCount(0);
}

/** Token del panel pedido directamente al API (los tests que no prueban el login entran así). */
export async function adminToken(request: APIRequestContext): Promise<string> {
  const res = await request.post('/api/admin/login', { data: { password: DEV_PASSWORD } });
  expect(res.ok()).toBeTruthy();
  return ((await res.json()) as { token: string }).token;
}

/** Deja la sesión del panel puesta antes de que cargue la página. */
export async function signIn(page: Page, request: APIRequestContext) {
  const token = await adminToken(request);
  await page.addInitScript(([key, value]) => sessionStorage.setItem(key, value), [TOKEN_KEY, token] as const);
}

/** Falla el test si la página intenta escribir algo en el panel (los E2E nunca deben guardar de verdad). */
export async function forbidAdminWrites(page: Page) {
  await page.route('**/api/admin/**', (route) => {
    const method = route.request().method();
    if (method === 'GET' || route.request().url().endsWith('/api/admin/login')) return route.fallback();
    throw new Error(`Escritura no permitida en un E2E: ${method} ${route.request().url()}`);
  });
}

/** Datos estructurados (JSON-LD) de la página. */
export async function jsonLd(page: Page): Promise<Record<string, unknown>[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((b) => {
    const data = JSON.parse(b) as { '@graph'?: Record<string, unknown>[] } & Record<string, unknown>;
    return data['@graph'] ?? [data];
  });
}
