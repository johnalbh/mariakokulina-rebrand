// Preselección del visitante, de principio a fin: ♡ en la rejilla de un álbum, clic en la foto ampliada,
// comentario, barra de arriba → /es/seleccion/, nombre → enlace de WhatsApp con la preselección dentro, y ese
// enlace abierto como lo vería Maria. No se abre WhatsApp: solo se lee el href del botón.
import { expect, test, type Page } from '@playwright/test';
import { isMobile } from './helpers';

const NOTE = 'Me encanta esta luz';

/** Un álbum publicado con al menos 3 fotos. */
async function albumWithPhotos(page: Page): Promise<string> {
  const res = await page.request.get('/api/albums?lang=es');
  const { albums } = (await res.json()) as { albums: { slug: string; count: number }[] };
  const album = albums.find((a) => a.count >= 3);
  expect(album, 'hace falta un álbum con 3 fotos o más').toBeDefined();
  return album!.slug;
}

/** La foto del álbum de la URL (al bajar se cargan debajo otros álbumes con las mismas posiciones). */
const gallery = (page: Page, selector: string) => page.locator(`#albumGallery ${selector}`);

/**
 * Guardar la foto ampliada con el gesto de cada pantalla: con ratón, un clic en ella (el escenario lo recibe en
 * el sitio de la foto; otro clic la quita); en el móvil (visor vertical), un doble toque, como en Instagram.
 */
async function clickOnPhoto(page: Page, mobile = false) {
  if (mobile) {
    const n = Number((await page.locator('#albLbCount').textContent())!.split(' / ')[0]);
    const pic = page.locator('#albLbReel .alb-lb-slide').nth(n - 1).locator('img');
    await expect.poll(() => pic.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
    const box = (await pic.boundingBox())!;
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 3 };
    await page.touchscreen.tap(at.x, at.y);
    await page.touchscreen.tap(at.x, at.y);
    return;
  }
  const img = page.locator('#albLbImg');
  await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
  const stage = await page.locator('#albLbStage').boundingBox();
  const photo = await img.boundingBox();
  await page.locator('#albLbStage').click({
    position: { x: photo!.x - stage!.x + photo!.width / 2, y: photo!.y - stage!.y + photo!.height / 3 },
  });
}

/** El mensaje que lleva el botón de WhatsApp y el enlace a la preselección que va dentro. */
async function whatsapp(page: Page) {
  const href = (await page.locator('#selWa').getAttribute('href')) ?? '';
  const text = new URL(href).searchParams.get('text') ?? '';
  const link = text.match(/https?:\/\/\S+\/es\/seleccion\/\?s=[\w-]+/)?.[0] ?? '';
  return { href, text, link };
}

test.describe('preselección', () => {
  test('guardar fotos, comentarlas y enviárselas a Maria con un enlace', async ({ page }, info) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const slug = await albumWithPhotos(page);
    await page.goto(`/es/portafolio/${slug}`);

    // 1 · ♡ en la primera foto de la rejilla: aparece la barra de arriba
    const bar = page.locator('#selBar');
    await expect(bar).toBeHidden();
    const firstHeart = gallery(page, '.album-heart[data-i="0"]');
    await firstHeart.click();
    await expect(firstHeart).toHaveAttribute('aria-pressed', 'true');
    await expect(bar).toBeVisible();
    await expect(bar.locator('[data-count]')).toHaveText('1 foto');
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'true'); // el ♡ no abre el visor

    // 2 · La tercera foto, ampliada: un clic en ella (doble toque en el móvil) la guarda
    await gallery(page, '.album-photo[data-i="2"]').click();
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false');
    const like = page.locator('#albLbLike');
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    await clickOnPhoto(page, isMobile(info));
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false'); // sigue abierto
    await expect(bar.locator('[data-count]')).toHaveText('2 fotos');

    // 3 · Comentario para Maria
    const note = page.locator('#albLbNote');
    await expect(note).toBeVisible();
    await note.fill(NOTE);
    await page.keyboard.press('Escape');
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'true');

    // 4 · La barra lleva a la preselección: 2 tarjetas, la segunda con su comentario
    await bar.locator('a').click();
    await expect(page).toHaveURL(/\/es\/seleccion\/$/);
    const cards = page.locator('#selGrid .sel-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.nth(1).locator('textarea')).toHaveValue(NOTE);
    await expect(page.locator('#selCount')).toHaveText('2 fotos');

    // 5 · Nombre → el botón de WhatsApp lleva el enlace con la preselección y la firma
    await page.locator('#selSend [name="name"]').fill('Ana y Pablo');
    await expect.poll(async () => (await whatsapp(page)).text).toMatch(/\n— Ana y Pablo$/);
    const { href, text, link } = await whatsapp(page);
    expect(href).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(text).toContain('(2 fotos)');
    expect(link).not.toBe('');

    // 6 · El enlace, como lo abre Maria: las dos fotos, el nombre y el comentario
    await page.goto(link);
    await expect(page.locator('main')).toHaveAttribute('data-mode', 'shared');
    await expect(page.locator('h1')).toContainText('Ana y Pablo');
    await expect(page.locator('.sel-grid .sel-card')).toHaveCount(2);
    await expect(page.locator('.sel-card-note-text')).toHaveText(NOTE);
    // y cada foto se amplía en el visor
    await page.locator('.sel-card-photo').first().click();
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false');
    await page.keyboard.press('Escape');

    // 7 · Un enlace manipulado (cortado) no enseña nada
    const s = new URL(link).searchParams.get('s')!;
    await page.goto(`/es/seleccion/?s=${s.slice(0, -8)}`);
    await expect(page.locator('.sel-empty')).toHaveText('Este enlace no contiene fotos o ya no es válido.');
    await expect(page.locator('.sel-card')).toHaveCount(0);

    expect(errors).toEqual([]);
  });

  test('sin fotos guardadas, la página invita a ver el portafolio', async ({ page }) => {
    await page.goto('/es/seleccion/');
    await expect(page.locator('#selEmpty')).toBeVisible();
    await expect(page.locator('#selSend')).toBeHidden();
    await expect(page.locator('#selBar')).toHaveCount(0);
  });

  test('un clic en una foto ya guardada la quita', async ({ page }, info) => {
    test.skip(isMobile(info), 'en el móvil el doble toque solo guarda (ver el test siguiente)');
    await page.goto(`/es/portafolio/${await albumWithPhotos(page)}`);
    await gallery(page, '.album-photo[data-i="1"]').click();
    await clickOnPhoto(page);
    await expect(page.locator('#albLbLike')).toHaveAttribute('aria-pressed', 'true');
    await clickOnPhoto(page);
    await expect(page.locator('#albLbLike')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false');
    await page.keyboard.press('Escape');
    await expect(gallery(page, '.album-heart[data-i="1"]')).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#selBar')).toBeHidden();
  });

  test('en el móvil, el doble toque guarda la foto ampliada (nunca la quita) y el ♡ la quita', async ({ page }, info) => {
    test.skip(!isMobile(info), 'gesto de pantalla táctil');
    await page.goto(`/es/portafolio/${await albumWithPhotos(page)}`);
    await gallery(page, '.album-photo[data-i="1"]').click();
    await expect(page.locator('#albumLb')).toHaveClass(/is-vertical/);
    const like = page.locator('#albLbLike');
    await clickOnPhoto(page, true);
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await page.waitForTimeout(400);
    await clickOnPhoto(page, true);
    await expect(like).toHaveAttribute('aria-pressed', 'true');
    await like.click();
    await expect(like).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('#albumLb')).toHaveAttribute('aria-hidden', 'false');
  });
});
