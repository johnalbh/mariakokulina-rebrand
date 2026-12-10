// Página de un álbum del portafolio (SSR): fotos, visor y enlaces.
import { expect, test } from '@playwright/test';
import { doubleTap, isMobile } from './helpers';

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

    // un clic (en el móvil, un toque) en la foto la abre
    await page.locator('#albumGallery .album-photo').first().click();
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false');
    await page.keyboard.press('Escape');
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'true');
  });

  test('al bajar hasta el final se carga debajo el siguiente álbum, y la URL sigue al que se ve', async ({ page, request }) => {
    const { albums } = (await (await request.get('/api/albums?lang=es')).json()) as { albums: { slug: string; title: string }[] };
    test.skip(albums.length < 2, 'hacen falta dos álbumes publicados');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`/es/portafolio/${albums[0].slug}`);
    await page.locator('#albumFeedEnd').scrollIntoViewIfNeeded();
    const second = page.locator('.album-chapter').nth(1);
    await expect(second).toBeAttached();
    const slug = (await second.getAttribute('data-slug'))!;
    expect(slug).not.toBe(albums[0].slug);
    await expect(second.locator('h2')).not.toBeEmpty();
    await expect(page.locator('.album-more')).toBeHidden(); // «Sigue mirando» sobra
    await second.evaluate((el) => el.scrollIntoView({ block: 'start' }));
    await expect(page).toHaveURL(new RegExp(`/es/portafolio/${slug}$`));
    await expect(page.locator('a.lang-btn[hreflang="en"]').first()).toHaveAttribute('href', new RegExp(`/en/portafolio/${slug}`));
    // sus fotos se abren en el visor con su álbum
    await second.locator('.album-photo').first().click();
    await expect(page.locator('#albLbTitle')).toHaveText((await second.locator('h2').textContent())!);
    expect(errors).toEqual([]);
  });

  test('en el móvil, cada álbum es un carrusel como en Instagram: de lado, con puntos, ♡ del álbum y nº de la foto', async ({ page, request }, info) => {
    test.skip(!isMobile(info), 'vista del móvil');
    const { albums } = (await (await request.get('/api/albums?lang=es')).json()) as { albums: { slug: string; count: number }[] };
    const album = albums.find((a) => a.count >= 3)!;
    await page.goto(`/es/portafolio/${album.slug}`);
    const gallery = page.locator('#albumGallery');
    const firstPhoto = gallery.locator('.album-photo').first();
    const width = page.viewportSize()!.width;
    await expect.poll(async () => Math.round((await firstPhoto.boundingBox())!.width)).toBe(width);
    const bar = page.locator('.album-chapter').first().locator('[data-post-bar]');
    const count = bar.locator('[data-post-count]');
    await expect(count).toHaveText(`1 / ${album.count}`);
    await expect(bar.locator('.album-dot.is-active')).toHaveCount(1);
    // deslizar de lado: la segunda foto ocupa el sitio de la primera y la barra la sigue
    await gallery.evaluate((el) => el.scrollTo({ left: el.clientWidth }));
    await expect(count).toHaveText(`2 / ${album.count}`);
    await expect.poll(async () => Math.round((await gallery.locator('.album-photo').nth(1).boundingBox())!.x)).toBe(0);
    // deslizar de lado sobre los puntos también pasa de foto
    // (sin la animación del desplazamiento de la página: el toque llegaría mientras se mueve)
    const dotsRow = bar.locator('[data-dots]');
    await dotsRow.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const height = page.viewportSize()!.height;
    await expect.poll(async () => {
      const b = await dotsRow.boundingBox();
      return Boolean(b && b.y > 0 && b.y + b.height < height);
    }).toBe(true);
    const dots = await dotsRow.boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const y = dots!.y + dots!.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 300, y }] });
    for (let i = 1; i <= 6; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 300 - 25 * i, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect(count).toHaveText(`3 / ${album.count}`);
    await gallery.evaluate((el) => el.scrollTo({ left: el.clientWidth }));
    await expect(count).toHaveText(`2 / ${album.count}`);
    // «♡ Me gusta el álbum» guarda arriba el álbum entero, como uno solo
    const like = bar.locator('[data-post-like]');
    await expect(like).toHaveText('Me gusta el álbum');
    await like.tap();
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await expect(like).toHaveText('Álbum guardado ✓');
    await expect(page.locator('#selBar [data-count]')).toHaveText('1 álbum');
    await expect(gallery.locator('.album-heart[data-i="1"]')).toHaveAttribute('aria-pressed', 'false'); // sus fotos, no una a una
    // cuadrícula, y se recuerda
    await page.locator('.album-view[data-view="grid"]').click();
    await expect(page.locator('#albumFeed')).toHaveClass(/is-grid/);
    await expect(bar).toBeHidden();
    await expect.poll(async () => (await firstPhoto.boundingBox())!.width).toBeLessThan(width / 2);
    await page.reload();
    await expect(page.locator('#albumFeed')).toHaveClass(/is-grid/);
  });

  test('en el móvil, como en Instagram: dos toques en la foto la guardan con el corazón grande; uno la abre', async ({ page, request }, info) => {
    test.skip(!isMobile(info), 'gesto de pantalla táctil');
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const { albums } = (await (await request.get('/api/albums?lang=es')).json()) as { albums: { slug: string; count: number }[] };
    const album = albums.find((a) => a.count >= 3)!;
    await page.goto(`/es/portafolio/${album.slug}`);
    // la primera vez, la pista en el centro de la primera foto
    await expect(page.locator('#albumGallery .album-photo[data-i="0"] .album-tap-hint')).toHaveText(/Toca dos veces para guardarla/);
    const chapter = page.locator('.album-chapter').first();
    const photo = page.locator('#albumGallery .album-photo[data-i="0"]');
    const heart = page.locator('#albumGallery .album-heart[data-i="0"]');
    await expect(heart).toBeHidden(); // sin guardar, la foto va limpia
    const top = async () => Math.round((await photo.boundingBox())!.y);
    await photo.scrollIntoViewIfNeeded();
    const before = await top();
    await doubleTap(page, photo);
    await expect(photo.locator('.album-burst')).toHaveCount(1);
    await expect(page.locator('#selBar [data-count]')).toHaveText('1 foto');
    await expect(heart).toBeVisible(); // guardada: su ♡ en la esquina
    await expect(heart).toHaveAttribute('aria-pressed', 'true');
    await expect(chapter.locator('[data-post-like]')).toHaveAttribute('aria-pressed', 'false'); // el del álbum, no
    await page.waitForTimeout(500); // el segundo toque ha cancelado la apertura: no se abre después
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'true');
    await expect(chapter.locator('[data-post-count]')).toHaveText(`1 / ${album.count}`); // la misma foto
    expect(await top()).toBe(before); // ni se mueve la página
    await expect(photo.locator('.album-burst')).toHaveCount(0);
    // su ♡ de la esquina la quita
    await heart.tap();
    await expect(heart).toBeHidden();
    await expect(page.locator('#selBar')).toBeHidden();
    // un toque solo la abre en grande
    await photo.tap();
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false');
    await expect(page.locator('#albLbCount')).toHaveText(`1 / ${album.count}`);
    expect(errors).toEqual([]);
  });

  test('en el móvil, seguir tocando la foto tras guardarla (5, 6 toques) solo la hace latir: no se abre el visor vertical', async ({ page, request }, info) => {
    test.skip(!isMobile(info), 'gesto de pantalla táctil');
    const { albums } = (await (await request.get('/api/albums?lang=es')).json()) as { albums: { slug: string; count: number }[] };
    const album = albums.find((a) => a.count >= 3)!;
    await page.goto(`/es/portafolio/${album.slug}`);
    const gallery = page.locator('#albumGallery');
    const photo = gallery.locator('.album-photo[data-i="0"]');
    await doubleTap(page, photo);
    const box = (await photo.boundingBox())!;
    for (let k = 0; k < 4; k++) {
      await page.waitForTimeout(450); // más lento que un doble toque, como se sigue tocando
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 3);
      await expect(photo.locator('.album-burst')).toHaveCount(1);
    }
    await page.waitForTimeout(800);
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'true');
    await expect(page.locator('#selBar [data-count]')).toHaveText('1 foto');
    // el carrusel sigue siendo de lado: no se desplaza en vertical y pasa a la siguiente
    expect(await gallery.evaluate((el) => [getComputedStyle(el).overflowY, el.scrollHeight <= el.clientHeight])).toEqual(['hidden', true]);
    await gallery.evaluate((el) => el.scrollTo({ left: el.clientWidth }));
    await expect(page.locator('.album-chapter').first().locator('[data-post-count]')).toHaveText(`2 / ${album.count}`);
  });

  test('«Sigue bajando» aparece al abrir el álbum y se va al bajar', async ({ page, request }) => {
    const { albums } = (await (await request.get('/api/albums?lang=es')).json()) as { albums: { slug: string }[] };
    await page.goto(`/es/portafolio/${albums[0].slug}`);
    const hint = page.locator('#albumScrollHint');
    await expect(hint).toHaveClass(/is-visible/);
    await expect(hint).toHaveCSS('opacity', '1');
    await page.evaluate(() => window.scrollBy(0, 600));
    await expect(hint).not.toHaveClass(/is-visible/);
  });

  test('en el móvil, el visor es vertical: las fotos se pasan hacia arriba', async ({ page, request }, info) => {
    test.skip(!isMobile(info), 'visor del móvil');
    const { albums } = (await (await request.get('/api/albums?lang=es')).json()) as { albums: { slug: string; count: number }[] };
    const album = albums.find((a) => a.count >= 3)!;
    await page.goto(`/es/portafolio/${album.slug}`);
    await page.locator('#albumGallery .album-photo[data-i="1"]').click();
    const lb = page.locator('#albumLb');
    await expect(lb).toHaveClass(/is-vertical/);
    await expect(page.locator('#albLbCount')).toHaveText(`2 / ${album.count}`);
    await expect(page.locator('#albLbSwipe')).toHaveClass(/is-visible/);
    const reel = page.locator('#albLbReel');
    await expect(reel.locator('.alb-lb-slide')).toHaveCount(album.count);
    expect(await reel.evaluate((el) => getComputedStyle(el).scrollSnapType)).toContain('y');
    await reel.evaluate((el) => el.scrollTo({ top: el.clientHeight * 2 }));
    await expect(page.locator('#albLbCount')).toHaveText(`3 / ${album.count}`);
    await expect(page.locator('#albLbSwipe')).not.toHaveClass(/is-visible/);
    await page.locator('#albLbClose').click();
    await expect(lb).toHaveAttribute('aria-hidden', 'true');
  });

  test('un álbum inexistente da 404', async ({ page }) => {
    const res = await page.goto('/es/portafolio/no-existe-este-album');
    expect(res?.status()).toBe(404);
  });
});
