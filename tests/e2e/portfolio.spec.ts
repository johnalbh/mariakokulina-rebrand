// Página de un álbum del portafolio (SSR): fotos, visor y enlaces.
import { expect, test } from '@playwright/test';

test.describe('álbum', () => {
  test('muestra sus fotos y las abre en el visor', async ({ page, request }) => {
    const { albums } = (await (await request.get('/api/albums?lang=es')).json()) as { albums: { slug: string; count: number }[] };
    expect(albums.length).toBeGreaterThan(0);
    const album = albums[0];

    const res = await page.goto(`/es/portafolio/${album.slug}`);
    expect(res?.status()).toBe(200);
    await expect(page.locator('h1')).toHaveCount(1);

    const photos = page.locator('main img');
    expect(await photos.count()).toBeGreaterThanOrEqual(Math.min(album.count, 1));

    const opener = page.locator('[data-i]').first();
    await opener.click();
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false');
    await page.keyboard.press('Escape');
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'true');
  });

  test('un álbum inexistente da 404', async ({ page }) => {
    const res = await page.goto('/es/portafolio/no-existe-este-album');
    expect(res?.status()).toBe(404);
  });
});
