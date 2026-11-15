// Paneles de Maria: /panel, /admin (álbumes) y /admin/seo. Solo lectura: cualquier escritura falla el test.
import { expect, test } from '@playwright/test';
import { DEV_PASSWORD, forbidAdminWrites, signIn } from './helpers';

test.describe('paneles', () => {
  test.beforeEach(async ({ page }) => {
    await forbidAdminWrites(page);
  });

  test('/panel enlaza todas las formas de editar la web', async ({ page }) => {
    await page.goto('/panel');
    for (const href of ['/es/?editar', '/admin', '/keystatic', '/admin/seo']) {
      await expect(page.locator(`a.panel-card[href="${href}"]`)).toBeVisible();
    }
  });

  test('/admin rechaza una contraseña incorrecta', async ({ page }) => {
    await page.goto('/admin');
    await page.locator('input[type="password"]').fill('no-es-la-clave');
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.getByText(/incorrecta/i)).toBeVisible();
    await expect(page.locator('input[type="password"]')).toBeVisible();
  });

  test('/admin entra con la contraseña y lista los álbumes', async ({ page }) => {
    await page.goto('/admin');
    await page.locator('input[type="password"]').fill(DEV_PASSWORD);
    await page.getByRole('button', { name: 'Entrar' }).click();
    await expect(page.locator('input[type="password"]')).toHaveCount(0);
    await expect(page.getByText(/Nuevo álbum/)).toBeVisible();
  });

  test('/admin/seo muestra el informe de cada página', async ({ page, request }) => {
    await signIn(page, request);
    await page.goto('/admin/seo');
    await expect(page.getByRole('heading', { name: 'Cómo te ve Google' })).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(3); // un informe por idioma
    await page.getByRole('button', { name: 'Todas', exact: true }).click(); // por defecto solo salen las que se pueden mejorar
    await expect(page.getByText('Inicio').first()).toBeVisible();
    await expect(page.getByText('Bodas').first()).toBeVisible();
  });
});
