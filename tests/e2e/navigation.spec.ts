// Navegación, idiomas y menú en un navegador real.
import { expect, test } from '@playwright/test';
import { LANGS, isMobile } from './helpers';

const PAGES = ['', 'bodas/', 'reservar', 'fotografa/malaga/'];

test.describe('navegación', () => {
  test('la raíz redirige a un idioma publicado', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/(es|en|uk)\/$/);
  });

  test('la raíz respeta el idioma elegido antes', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('mk-lang', 'uk'));
    await page.goto('/');
    await expect(page).toHaveURL(/\/uk\/$/);
  });

  for (const lang of LANGS) {
    for (const path of PAGES) {
      test(`/${lang}/${path} responde, declara su idioma y tiene un solo h1`, async ({ page }) => {
        const res = await page.goto(`/${lang}/${path}`);
        expect(res?.status()).toBe(200);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('h1')).not.toBeEmpty();
      });
    }
  }

  test('el selector de idioma conserva la página', async ({ page }, info) => {
    await page.goto('/es/bodas/');
    if (isMobile(info)) await page.locator('#navToggle').click();
    const scope = isMobile(info) ? page.locator('.lang-switch--menu') : page.locator('.site-header .lang-switch');
    await scope.getByRole('link', { name: /EN/ }).click();
    await expect(page).toHaveURL(/\/en\/bodas\/?$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('el menú lateral se abre, atrapa el foco y se cierra con Escape', async ({ page }) => {
    await page.goto('/es/');
    const overlay = page.locator('#menuOverlay');
    await page.locator('#navToggle').click();
    await expect(overlay).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('#navToggle')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#menuClose')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(overlay).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#navToggle')).toBeFocused();
  });

  test('el menú lleva a la página de bodas', async ({ page }) => {
    await page.goto('/es/');
    await page.locator('#navToggle').click();
    await page.locator('.menu-nav').getByRole('link', { name: 'Bodas', exact: true }).click();
    await expect(page).toHaveURL(/\/es\/bodas\/?$/);
  });

  test('una ruta inexistente da 404', async ({ page }) => {
    const res = await page.goto('/es/no-existe-esta-pagina/');
    expect(res?.status()).toBe(404);
  });

  test('ninguna página principal deja errores en la consola', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    for (const path of PAGES) await page.goto(`/es/${path}`, { waitUntil: 'networkidle' });
    expect(errors).toEqual([]);
  });
});
