// Portada: portafolio con pestañas, visor de fotos, carruseles, preguntas y «Consulta tu fecha».
import { expect, test, type Page } from '@playwright/test';
import { SHOW_PRICES } from './helpers';

const visibleTiles = (page: Page) => page.locator('#pfGrid .pf-item:not([hidden])');

test.describe('portada', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/es/', { waitUntil: 'networkidle' }); // incluye el refresco de /api/albums
  });

  test('las pestañas del portafolio filtran por categoría', async ({ page }) => {
    const weddings = page.locator('.pf-tab[data-cat="wedding"]');
    await weddings.click();
    await expect(weddings).toHaveAttribute('aria-selected', 'true');
    const cats = await visibleTiles(page).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.cat));
    expect(cats.length).toBeGreaterThan(0);
    expect(new Set(cats)).toEqual(new Set(['wedding']));

    await page.locator('.pf-tab[data-cat="all"]').click();
    await expect(page.locator('.pf-tab[data-cat="all"]')).toHaveAttribute('aria-selected', 'true');
  });

  test('al bajar se descubren más álbumes solos, y «Cargar más» llega hasta el final', async ({ page }) => {
    const more = page.locator('#pfMore');
    const total = await page.locator('#pfGrid .pf-item').count();
    const first = await visibleTiles(page).count();
    expect(first).toBeGreaterThan(0);
    test.skip(first === total, 'hacen falta más álbumes de los que caben en una fila');
    // Al acercarse al botón, la fila siguiente aparece sin pulsar nada
    await more.scrollIntoViewIfNeeded();
    await expect.poll(() => visibleTiles(page).count()).toBeGreaterThan(first);
    // El resto, con el botón (clic por script: mientras, el observador puede descubrir filas y moverlo)
    await expect.poll(async () => {
      await more.evaluate((b) => (b as HTMLElement).click());
      return visibleTiles(page).count();
    }).toBe(total);
    await expect(more).toBeHidden();
  });

  test('un álbum del portafolio abre su página', async ({ page }) => {
    const first = visibleTiles(page).first();
    const href = await first.getAttribute('href');
    await first.click();
    await expect(page).toHaveURL(new RegExp(`${href}/?$`));
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test('la tira de fotos abre el visor, avanza con el teclado y se cierra con Escape', async ({ page }) => {
    const lightbox = page.locator('#albumLb');
    await page.locator('#heroStrip .hero-frame').first().click();
    await expect(lightbox).toHaveClass(/is-open/);
    await expect(lightbox).toHaveAttribute('aria-hidden', 'false');
    const counter = page.locator('#albLbCounter');
    const before = await counter.textContent();
    await page.keyboard.press('ArrowRight');
    await expect(counter).not.toHaveText(before ?? '');
    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveAttribute('aria-hidden', 'true');
  });

  test('el carrusel de servicios avanza y actualiza el contador', async ({ page }) => {
    const services = page.locator('#services');
    const counter = services.locator('[data-counter]');
    await services.scrollIntoViewIfNeeded();
    await expect(counter).toHaveText(/^01 \//);
    await services.locator('[data-next]').click();
    await expect(counter).toHaveText(/^02 \//);
    await services.locator('[data-prev]').click();
    await expect(counter).toHaveText(/^01 \//);
  });

  test('las preguntas frecuentes se despliegan', async ({ page }) => {
    const first = page.locator('#faq details').first();
    await first.locator('summary').click();
    await expect(first).toHaveAttribute('open', '');
  });

  /** Pulsa «Consulta tu fecha» y devuelve las URLs que intentó abrir (window.open se intercepta). */
  async function checkDate(page: Page, type: string, place?: string): Promise<string[]> {
    await page.addInitScript(() => {
      (window as unknown as { __opened: string[] }).__opened = [];
      window.open = ((url: string) => { (window as unknown as { __opened: string[] }).__opened.push(url); return null; }) as typeof window.open;
    });
    await page.reload();
    await page.locator('#avType').selectOption(type);
    if (place) await page.locator('#avPlace').fill(place);
    await page.locator('#availBtn').click();
    return page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
  }

  test('«Consulta tu fecha» de boda prepara el mensaje de WhatsApp con los datos', async ({ page }) => {
    const opened = await checkDate(page, 'wedding', 'Ronda');
    expect(opened).toHaveLength(1);
    const url = new URL(opened[0]);
    expect(url.hostname).toBe('wa.me');
    expect(url.searchParams.get('text')).toContain('Ronda');
  });

  test('«Consulta tu fecha» de una sesión: reserva online con precios, WhatsApp sin ellos', async ({ page }) => {
    if (SHOW_PRICES) {
      await page.locator('#avType').selectOption('family');
      await page.locator('#availBtn').click();
      await expect(page).toHaveURL(/\/es\/reservar\/?$/);
      return;
    }
    const opened = await checkDate(page, 'family');
    expect(opened).toHaveLength(1);
    expect(new URL(opened[0]).hostname).toBe('wa.me');
    await expect(page).toHaveURL(/\/es\/$/);
  });
});
