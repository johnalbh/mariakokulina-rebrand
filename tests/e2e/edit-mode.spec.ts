// Modo edición de la web (?editar): Maria cambia textos sobre la página. El guardado se intercepta: se
// comprueba lo que se enviaría y no se escribe nada en content/.
import { expect, test, type Locator, type Page, type Request } from '@playwright/test';
import { DEV_PASSWORD, signIn } from './helpers';

const bar = (page: Page) => page.locator('.mk-bar');
const heroTitle = (page: Page) => page.locator('[data-cms="home:hero.title"]');

/** El cursor se queda donde se pulsó: para escribir al final se lleva allí (Fin no cruza los saltos de línea). */
const caretToEnd = (el: Locator) => el.evaluate((node) => {
  const range = document.createRange();
  range.selectNodeContents(node);
  range.collapse(false);
  getSelection()?.removeAllRanges();
  getSelection()?.addRange(range);
});

/** Intercepta el guardado y devuelve las peticiones recibidas. */
async function captureSaves(page: Page, response: Record<string, unknown> = { ok: true, changed: true, backend: 'local', commit: null }) {
  const saves: Request[] = [];
  await page.route('**/api/admin/content', (route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    saves.push(route.request());
    return route.fulfill({ json: response });
  });
  return saves;
}

test.describe('modo edición', () => {
  test('los visitantes no cargan el editor', async ({ page }) => {
    const requests: string[] = [];
    page.on('request', (r) => requests.push(r.url()));
    await page.goto('/es/', { waitUntil: 'networkidle' });
    await expect(bar(page)).toHaveCount(0);
    expect(requests.filter((u) => u.includes('inline-edit'))).toEqual([]);
    await expect(page.locator('#mk-edit-styles')).toHaveCount(0);
    await expect(heroTitle(page)).toHaveCount(1); // la marca está, el editor no
  });

  test('pide la contraseña del panel y entra', async ({ page }) => {
    await page.goto('/es/?editar');
    await expect(bar(page)).toBeVisible();
    await bar(page).locator('input[type="password"]').fill(DEV_PASSWORD);
    await bar(page).getByRole('button', { name: 'Entrar' }).click();
    await expect(bar(page).getByRole('button', { name: 'Guardar' })).toBeVisible();
    await expect(page).toHaveURL(/\/es\/$/); // ?editar desaparece de la URL; el modo sigue en la pestaña
  });

  test.describe('con sesión', () => {
    test.beforeEach(async ({ page, request }) => {
      await signIn(page, request);
      await page.goto('/es/?editar');
      await expect(bar(page).getByRole('button', { name: 'Guardar' })).toBeVisible();
      await expect(page.locator('body.mk-ready')).toHaveCount(1); // textos cargados: ya se puede editar
    });

    test('cambia un título, ve los otros idiomas y guarda solo ese cambio', async ({ page }) => {
      const saves = await captureSaves(page);
      const title = heroTitle(page);
      await title.click();
      await expect(title).toHaveAttribute('contenteditable', /plaintext-only|true/);
      await expect(page.locator('.mk-panel')).toBeVisible();
      await expect(page.locator('.mk-panel textarea')).toHaveCount(2); // EN y UA

      await caretToEnd(title);
      await page.keyboard.type(' hoy');
      await expect(bar(page)).toContainText('1 cambio sin guardar');

      await bar(page).getByRole('button', { name: 'Guardar' }).click();
      await expect(bar(page)).toContainText('Guardado');
      expect(saves).toHaveLength(1);
      const body = saves[0].postDataJSON() as { changes: { file: string; path: string; lang: string; value: string; base: string }[] };
      expect(body.changes).toHaveLength(1);
      expect(body.changes[0]).toMatchObject({ file: 'home', path: 'hero.title', lang: 'es' });
      expect(body.changes[0].value).toMatch(/hoy$/);
      expect(body.changes[0].base).not.toMatch(/hoy$/);
      await expect(title.locator('em')).toHaveCount(1); // vuelve a pintarse con la palabra en bronce
    });

    test('Escape deshace el texto que se está editando', async ({ page }) => {
      const title = heroTitle(page);
      const original = await title.innerHTML();
      await title.click();
      await page.keyboard.type('XYZ');
      await page.keyboard.press('Escape');
      await expect(title).not.toHaveAttribute('contenteditable');
      expect(await title.innerHTML()).toBe(original);
      await expect(bar(page)).toContainText('Sin cambios');
    });

    test('los cambios pendientes sobreviven al cambiar de página', async ({ page }) => {
      await heroTitle(page).click();
      await page.keyboard.type('!');
      await page.locator('body').click({ position: { x: 5, y: 5 } });
      await page.goto('/es/bodas/');
      await expect(bar(page)).toContainText('1 cambio sin guardar');
      await page.goto('/es/');
      await expect(heroTitle(page)).toHaveClass(/mk-dirty/);
    });

    test('las tarjetas con textos no abren su enlace en modo edición', async ({ page }) => {
      const card = page.locator('.svc-card').first();
      await card.locator('.svc-card-photo').click();
      await expect(page).toHaveURL(/\/es\/$/);
      await expect(bar(page)).toContainText('las tarjetas no abren su enlace');
    });

    test('un conflicto con Keystatic deja elegir la versión', async ({ page }) => {
      await page.route('**/api/admin/content', (route) => {
        if (route.request().method() !== 'POST') return route.fallback();
        const { changes } = route.request().postDataJSON() as { changes: { file: string; path: string; lang: string }[] };
        return route.fulfill({ status: 409, json: { error: 'conflict', conflicts: changes.map((c) => ({ ...c, current: 'Versión de Keystatic' })) } });
      });
      await heroTitle(page).click();
      await page.keyboard.type('!');
      await bar(page).getByRole('button', { name: 'Guardar' }).click();
      await expect(bar(page)).toContainText('Keystatic');
      await expect(heroTitle(page)).toHaveClass(/mk-conflict/);
      await bar(page).getByRole('button', { name: 'Los de Keystatic' }).click();
      await expect(heroTitle(page)).toHaveText('Versión de Keystatic');
      await expect(bar(page)).toContainText('Sin cambios');
    });

    test('«Salir» vuelve a la web normal', async ({ page }) => {
      await bar(page).getByRole('button', { name: 'Salir' }).click();
      await expect(bar(page)).toHaveCount(0);
      await expect(heroTitle(page)).not.toHaveClass(/mk-dirty/);
    });
  });
});
