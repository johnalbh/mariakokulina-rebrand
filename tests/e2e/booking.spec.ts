// Reserva online de sesiones (Stripe en modo simulado) y reserva de boda.
import { expect, test } from '@playwright/test';
import { hydrated } from './helpers';

test.describe('reserva', () => {
  test('una sesión se reserva de principio a fin en modo simulado', async ({ page }) => {
    await page.goto('/es/reservar');
    await hydrated(page);
    const cards = page.locator('.bk2-card');
    await expect(cards.first()).toBeVisible();
    const sessionName = (await cards.first().locator('.bk2-card-name').textContent())?.trim();
    await cards.first().click();

    // Sin datos no se envía nada
    const pay = page.getByRole('button', { name: /Pagar señal/ });
    await pay.click();
    await expect(page.locator('.bk2-err')).toBeVisible();

    const inputs = page.locator('.bk2-field input');
    await inputs.nth(0).fill('Ana Prueba');
    await inputs.nth(1).fill('ana@example.com');
    await inputs.nth(2).fill('+34600000000');
    await expect(page.locator('.bk2-summary')).toContainText(sessionName ?? '');

    await pay.click();
    await expect(page).toHaveURL(/\/es\/reservar\/gracias\?.*mock=1/);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('«Atrás» vuelve a la lista de sesiones', async ({ page }) => {
    await page.goto('/es/reservar');
    await hydrated(page);
    await page.locator('.bk2-card').first().click();
    await page.getByRole('button', { name: /Atrás/ }).click();
    await expect(page.locator('.bk2-card').first()).toBeVisible();
  });

  test('la reserva de boda lleva a la confirmación con la videollamada', async ({ page }) => {
    await page.goto('/es/bodas/');
    await hydrated(page);
    const flow = page.locator('#reserve');
    await flow.scrollIntoViewIfNeeded();
    await flow.locator('.bk2-cta-big').first().click();
    const inputs = flow.locator('.bk2-field input:not([type="date"])');
    // Datos mínimos: nombre, email y WhatsApp son los tres últimos campos de texto antes del canal
    const count = await inputs.count();
    await inputs.nth(count - 3).fill('Luis Prueba');
    await inputs.nth(count - 2).fill('luis@example.com');
    await inputs.nth(count - 1).fill('+34600000001');
    await flow.locator('.bk2-btn').click();
    await expect(page).toHaveURL(/\/es\/reservar\/gracias\?.*call=1/);
  });
});
