// SEO tal como lo ve un buscador: <head>, datos estructurados, sitemap y robots.
import { expect, test } from '@playwright/test';
import { LANGS, jsonLd } from './helpers';

const SITE = 'https://mariakokulina.com';

test.describe('SEO', () => {
  test.skip(({ isMobile }) => isMobile, 'El <head> no depende del dispositivo');

  for (const path of ['', 'bodas/', 'fotografa/malaga/']) {
    test(`/es/${path}: título, descripción, canonical, hreflang y Open Graph`, async ({ page }) => {
      await page.goto(`/es/${path}`);
      await expect(page).toHaveTitle(/Maria Kokulina/);
      const description = await page.locator('meta[name="description"]').getAttribute('content');
      expect(description?.length).toBeGreaterThan(50);

      const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
      expect(canonical).toBe(`${SITE}/es/${path}`);

      for (const lang of LANGS) {
        await expect(page.locator(`link[rel="alternate"][hreflang="${lang}"]`)).toHaveAttribute('href', `${SITE}/${lang}/${path}`);
      }
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', `${SITE}/en/${path}`);

      await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /^https:\/\//);
      await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
    });
  }

  test('la portada publica la empresa local y sus preguntas frecuentes', async ({ page }) => {
    await page.goto('/es/');
    const types = (await jsonLd(page)).map((n) => n['@type']).flat();
    expect(types).toEqual(expect.arrayContaining(['WebSite', 'FAQPage']));
    expect(types.some((t) => t === 'LocalBusiness' || t === 'ProfessionalService')).toBe(true);
  });

  test('las páginas privadas no se indexan', async ({ page }) => {
    for (const path of ['/panel', '/admin', '/es/reservar/gracias']) {
      await page.goto(path);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    }
  });

  test('el sitemap lista las páginas en los tres idiomas con sus alternativas', async ({ request }) => {
    const res = await request.get('/sitemap.xml');
    expect(res.ok()).toBe(true);
    expect(res.headers()['content-type']).toContain('xml');
    const xml = await res.text();
    for (const lang of LANGS) {
      expect(xml).toContain(`<loc>${SITE}/${lang}/</loc>`);
      expect(xml).toContain(`<loc>${SITE}/${lang}/bodas/</loc>`);
      expect(xml).toContain(`<loc>${SITE}/${lang}/fotografa/malaga/</loc>`);
    }
    expect(xml).toContain('hreflang="x-default"');
    expect(xml).not.toContain('/admin');
    expect(xml).not.toContain('/panel');
  });

  test('robots.txt cierra los paneles y apunta al sitemap', async ({ request }) => {
    const robots = await (await request.get('/robots.txt')).text();
    for (const path of ['/admin', '/panel', '/keystatic', '/api/']) expect(robots).toContain(`Disallow: ${path}`);
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });
});
