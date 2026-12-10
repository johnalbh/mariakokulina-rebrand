// @vitest-environment happy-dom
// Página /<lang>/seleccion/ (src/pages/[lang]/seleccion.astro), renderizada en el servidor:
//   · sin ?s= → el armazón de la vista propia (lo rellena page.ts con lo guardado en el navegador);
//   · con ?s= → la preselección recibida, entera desde el enlace, solo lectura; enlaces rotos o manipulados
//     → aviso, nunca fotos ajenas ni marcado inyectado.
// Y lo que añade Layout.astro a todas las páginas: la barra de la preselección y el aviso de derechos de autor.
import { describe, expect, it, vi } from 'vitest';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { deflateRawSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { strings } from '../../../src/i18n/strings';
import { encodeSelection, type Selection } from '../../../src/lib/selection/codec';
import { parseHtml, renderAstro, siteRequest, stripDevAttrs } from '../site/helpers';

// Importar Layout.astro en Vitest ejecuta su <script> (site.ts): aquí solo interesa el HTML del servidor.
vi.mock('../../../src/scripts/site', () => ({}));

import SelectionPage from '../../../src/pages/[lang]/seleccion.astro';
import Layout from '../../../src/layouts/Layout.astro';

const es = strings('es');

async function render(lang: string, query = '') {
  const html = stripDevAttrs(await renderAstro(SelectionPage, { params: { lang }, request: siteRequest(`/${lang}/seleccion/${query}`) }));
  return { html, doc: parseHtml(html) };
}
const pageData = (doc: Document) => JSON.parse(doc.getElementById('selectionData')!.textContent!);
const packed = (data: unknown) => `z${Buffer.from(deflateRawSync(Buffer.from(JSON.stringify(data)))).toString('base64url')}`;

const SHARED: Selection = {
  name: 'Ana & Pablo',
  message: 'Boda en Ronda, septiembre.\nNos encanta la luz natural.',
  items: [
    { src: '/photos/albums/boda/1.jpg', thumb: '/photos/albums/boda/1-thumb.jpg', title: 'Boda de Holly y Erik', note: 'La luz del atardecer' },
    { src: '/photos/albums/boda/2.jpg' },
  ],
};

describe('/<lang>/seleccion/', () => {
  it('404 con un idioma que no existe', async () => {
    const container = await AstroContainer.create();
    const res = await container.renderToResponse(SelectionPage, { params: { lang: 'fr' }, request: siteRequest('/fr/seleccion/') });
    expect(res.status).toBe(404);
  });

  it('es privada: noindex, y robots.txt la excluye', async () => {
    const { html } = await render('es');
    expect(html).toContain('<meta name="robots" content="noindex, nofollow">');
    expect(readFileSync('public/robots.txt', 'utf8')).toMatch(/^Disallow: \/\*\/seleccion$/m);
  });

  describe('vista propia (sin ?s=)', () => {
    it('título, intro y el armazón que rellena page.ts: vacío, rejilla, plantilla y formulario oculto', async () => {
      const { doc } = await render('es');
      expect(doc.querySelector('main')!.dataset.mode).toBe('own');
      expect(doc.querySelector('h1')!.innerHTML).toBe('Las fotos que te <em>inspiran</em>');
      expect(doc.querySelector('.sel-intro')!.textContent).toBe(es.selection.intro);
      expect(doc.getElementById('selEmpty')!.textContent).toContain(es.selection.empty);
      expect(doc.querySelector('#selEmpty a')!.getAttribute('href')).toBe('/es/#portfolio');
      expect(doc.getElementById('selGrid')!.children).toHaveLength(0);
      const tpl = doc.getElementById('selCardTpl') as HTMLTemplateElement;
      for (const sel of ['[data-open] img', '.alb-num', '[data-title]', 'textarea', '[data-remove]']) expect(tpl.content.querySelector(sel), sel).not.toBeNull();
      expect(tpl.content.querySelector('textarea')!.getAttribute('maxlength')).toBe('300');
      const form = doc.getElementById('selSend') as HTMLFormElement;
      expect(form.hidden).toBe(true);
      expect(form.querySelector('[name="name"]')!.getAttribute('maxlength')).toBe('60');
      expect(form.querySelector('[name="message"]')!.getAttribute('maxlength')).toBe('600');
      expect(doc.getElementById('selWa')!.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/\d+$/);
      expect(doc.getElementById('selWa')!.getAttribute('rel')).toBe('noopener');
    });

    it('datos para page.ts: modo, WhatsApp, palabras para «1 álbum · 3 fotos» y textos de los botones', async () => {
      const { doc } = await render('es');
      expect(pageData(doc)).toEqual({
        mode: 'own',
        wa: doc.getElementById('selWa')!.getAttribute('href'),
        lang: 'es',
        words: es.selection.countWords,
        wholeAlbum: es.selection.wholeAlbum,
        viewAlbum: es.selection.viewAlbum,
        albumNotePlaceholder: es.selection.albumNotePlaceholder,
        albumBase: '/es/portafolio/',
        waText: es.selection.waText,
        copied: es.selection.copied,
        clear: es.selection.clear,
        clearConfirm: es.selection.clearConfirm,
        lightboxTitle: es.selection.bar,
        items: [],
      });
    });

    it('en ucraniano, sus palabras y su plural («фото» no cambia)', async () => {
      const { doc } = await render('uk');
      expect(pageData(doc)).toMatchObject({ lang: 'uk', words: strings('uk').selection.countWords, albumBase: '/uk/portafolio/' });
    });

    it('la plantilla de tarjeta tiene sitio para «Álbum completo · 34 fotos» (oculto en las fotos)', async () => {
      const { doc } = await render('es');
      const kind = (doc.getElementById('selCardTpl') as HTMLTemplateElement).content.querySelector<HTMLElement>('[data-kind]')!;
      expect(kind.hidden).toBe(true);
    });

    it('no repite la barra de la preselección (ya es su página), pero lleva el visor', async () => {
      const { doc } = await render('es');
      expect(doc.getElementById('selBar')).toBeNull();
      expect(doc.getElementById('albumLb')).not.toBeNull();
    });
  });

  describe('vista compartida (?s=…, lo que recibe Maria)', () => {
    it('pinta las fotos, con miniatura, título y comentario, el nombre en el título y el mensaje', async () => {
      const { doc } = await render('es', `?s=${await encodeSelection(SHARED)}`);
      expect(doc.querySelector('main')!.dataset.mode).toBe('shared');
      expect(doc.querySelector('h1')!.innerHTML).toBe('La preselección de <em>Ana &amp; Pablo</em>');
      expect(doc.querySelector('.sel-head .label')!.textContent).toBe(es.selection.sharedLabel);
      expect(doc.querySelector('.sel-message')!.textContent).toBe(SHARED.message);
      expect(doc.querySelector('.sel-count')!.textContent).toBe('2 fotos');
      const cards = [...doc.querySelectorAll('.sel-grid .sel-card')];
      expect(cards).toHaveLength(2);
      expect(cards.map((c) => c.querySelector('img')!.getAttribute('src'))).toEqual(['/photos/albums/boda/1-thumb.jpg', '/photos/albums/boda/2.jpg']);
      expect(cards[0].querySelector('img')!.getAttribute('alt')).toBe('Boda de Holly y Erik');
      expect(cards[0].querySelector('.sel-card-title')!.textContent).toBe('Boda de Holly y Erik');
      expect(cards[0].querySelector('.sel-card-note-text')!.textContent).toBe('La luz del atardecer');
      expect(cards[1].querySelector('.sel-card-body')).toBeNull();
      expect(cards.map((c) => c.querySelector('.sel-card-photo')!.getAttribute('data-i'))).toEqual(['0', '1']);
      expect(cards.map((c) => c.querySelector('.alb-num')!.textContent)).toEqual(['01', '02']);
      expect(doc.getElementById('selOwn')).toBeNull();
    });

    it('un álbum entero: su portada enlaza al álbum, con «Álbum completo · 34 fotos»; el visor, solo para las fotos', async () => {
      const album = { src: '/photos/albums/boda/1.jpg', thumb: '/photos/albums/boda/1-thumb.jpg', title: 'Boda de Holly y Erik', album: 'boda-holly-y-erik', count: 34, note: 'Todo' };
      const { doc } = await render('en', `?s=${await encodeSelection({ items: [SHARED.items[1], album, SHARED.items[0]] })}`);
      expect(doc.querySelector('.sel-count')!.textContent).toBe('1 album · 2 photos');
      const cards = [...doc.querySelectorAll<HTMLElement>('.sel-grid .sel-card')];
      expect(cards.map((c) => c.classList.contains('is-album'))).toEqual([false, true, false]);
      const link = cards[1].querySelector('a.sel-card-photo')!;
      expect(link.getAttribute('href')).toBe('/en/portafolio/boda-holly-y-erik');
      expect(link.getAttribute('aria-label')).toBe('View the album: Boda de Holly y Erik');
      expect(cards[1].querySelector('.sel-card-kind')!.textContent).toBe('Whole album · 34 photos');
      expect(cards[1].querySelector('.sel-card-note-text')!.textContent).toBe('Todo');
      expect(cards[1].querySelector('[data-i]')).toBeNull();
      expect([cards[0], cards[2]].map((c) => c.querySelector('.sel-card-photo')!.getAttribute('data-i'))).toEqual(['0', '1']);
      expect(cards.map((c) => c.querySelector('.alb-num')!.textContent)).toEqual(['01', '02', '03']);
    });

    it('datos para el visor: las fotos del enlace', async () => {
      const { doc } = await render('es', `?s=${await encodeSelection(SHARED)}`);
      expect(pageData(doc)).toMatchObject({ mode: 'shared', lightboxTitle: es.selection.sharedLabel, items: SHARED.items });
    });

    it('invita a reservar y a hacer la propia, y enseña la barra (la preselección de quien lo abre)', async () => {
      const { doc } = await render('en', `?s=${await encodeSelection(SHARED)}`);
      expect(doc.querySelector('.sel-foot .btn')!.getAttribute('href')).toBe('/en/#inquire');
      expect(doc.querySelector('.sel-foot .link-cta')!.getAttribute('href')).toBe('/en/#portfolio');
      expect(doc.getElementById('selBar')).not.toBeNull();
    });

    it('sin nombre: título genérico', async () => {
      const { doc } = await render('es', `?s=${await encodeSelection({ items: SHARED.items })}`);
      expect(doc.querySelector('h1')!.innerHTML).toBe('Una preselección de <em>referencia</em>');
      expect(doc.querySelector('.sel-message')).toBeNull();
    });

    it('un nombre o un texto con marcado se ve como texto, nunca como HTML', async () => {
      const evil = '<img src=x onerror=alert(1)>';
      const s = packed({ v: 1, n: `${evil}*`, m: `</blockquote>${evil}`, i: [['/photos/a.jpg', '', `"><script>alert(1)</script>`, evil]] });
      const { html, doc } = await render('es', `?s=${s}`);
      expect(html).not.toContain('<img src=x');
      // Ningún elemento inyectado: ni <img onerror> ni <script> fuera de los de la página
      expect(doc.querySelectorAll('[onerror]')).toHaveLength(0);
      expect([...doc.querySelectorAll('script')].some((el) => el.textContent?.includes('alert(1)') && el.id !== 'selectionData')).toBe(false);
      expect(doc.querySelector('h1')!.textContent).toBe(`La preselección de ${evil}`);
      expect(doc.querySelector('h1 em')!.textContent).toBe(evil); // los * del nombre no rompen el énfasis
      expect(doc.querySelector('.sel-message')!.textContent).toBe(`</blockquote>${evil}`);
      expect(doc.querySelector('.sel-card-note-text')!.textContent).toBe(evil);
      // El título va en el alt, sin salirse del atributo (la imagen conserva solo sus atributos)
      const img = doc.querySelector('.sel-card img')!;
      expect(img.getAttributeNames().sort()).toEqual(['alt', 'decoding', 'loading', 'src']);
      expect(img.getAttribute('alt')).toContain('<script>alert(1)</script>');
      // Los datos para el script tampoco pueden cerrar su <script>
      expect(doc.getElementById('selectionData')!.textContent).not.toContain('<');
    });

    it.each([
      ['manipulado', '?s=zAAAAtampered'],
      ['vacío', '?s='],
      ['con fotos de otra web', `?s=${packed({ v: 1, n: 'Ana', i: [['https://evil.com/x.jpg']] })}`],
    ])('enlace %s: aviso, sin fotos ni nombre', async (_, query) => {
      const { doc } = await render('es', query);
      expect(doc.querySelector('main')!.dataset.mode).toBe('shared');
      expect(doc.querySelector('.sel-empty')!.textContent).toBe(es.selection.sharedInvalid);
      expect(doc.querySelectorAll('.sel-card')).toHaveLength(0);
      expect(doc.querySelector('h1')!.innerHTML).toBe('Una preselección de <em>referencia</em>');
      expect(pageData(doc).items).toEqual([]);
    });

    it('una foto ajena entre las buenas se descarta y el resto se ve', async () => {
      const s = packed({ v: 1, i: [['https://evil.com/x.jpg'], ['/photos/ok.jpg']] });
      const { doc } = await render('es', `?s=${s}`);
      expect([...doc.querySelectorAll('.sel-card img')].map((i) => i.getAttribute('src'))).toEqual(['/photos/ok.jpg']);
      expect(doc.querySelector('.sel-count')!.textContent).toBe('1 foto');
    });
  });
});

describe('Layout.astro: barra de la preselección y aviso de derechos de autor', () => {
  const layout = async (props: Record<string, unknown> = {}, lang = 'es') =>
    parseHtml(stripDevAttrs(await renderAstro(Layout, { props: { lang, title: 'T', description: 'D', ...props }, slots: { default: '<main></main>' } })));

  it('barra oculta (la enseña bar.ts al guardar), enlazada a la preselección, con textos para 1 y varias', async () => {
    const doc = await layout({}, 'en');
    const bar = doc.getElementById('selBar')!;
    expect(bar.hidden).toBe(true);
    expect(bar.querySelector('a')!.getAttribute('href')).toBe('/en/seleccion/');
    expect(bar.querySelector('[data-count]')).not.toBeNull();
    // Las palabras para contar («1 album · 3 photos»), como datos de página (bar.ts)
    expect(JSON.parse(bar.querySelector('#selBarWords')!.textContent!)).toEqual({ lang: 'en', words: strings('en').selection.countWords });
    expect(bar.querySelector('[data-thumbs]')).not.toBeNull();
    expect(bar.querySelector<HTMLElement>('.sel-bar-tip')!.hidden).toBe(true);
    expect(bar.querySelector('.sel-bar-tip')!.textContent).toBe(strings('en').selection.firstTip);
    // antes del contenido: la barra va arriba
    expect(doc.body.innerHTML.indexOf('id="selBar"')).toBeLessThan(doc.body.innerHTML.indexOf('<main'));
  });

  it('aviso de derechos de autor oculto, con la pista de ♡ cuando hay barra', async () => {
    const doc = await layout();
    const toast = doc.getElementById('guardToast')!;
    expect(toast.hidden).toBe(true);
    expect(toast.getAttribute('role')).toBe('status');
    expect(toast.querySelector('b')!.textContent).toBe(es.protect.notice);
    expect(toast.querySelector('span')!.textContent).toBe(es.protect.hint);
  });

  it('las páginas sin WhatsApp (paneles) o independientes (landing) no llevan barra ni pista de ♡, pero sí el aviso', async () => {
    for (const props of [{ showWhatsApp: false }, { standalone: true }]) {
      const doc = await layout(props);
      expect(doc.getElementById('selBar'), JSON.stringify(props)).toBeNull();
      expect(doc.getElementById('guardToast')).not.toBeNull();
      expect(doc.querySelector('#guardToast span')).toBeNull();
    }
  });

  it('selectionBar fuerza la barra (o la quita) aunque la página diga otra cosa', async () => {
    expect((await layout({ selectionBar: false })).getElementById('selBar')).toBeNull();
    expect((await layout({ showWhatsApp: false, selectionBar: true })).getElementById('selBar')).not.toBeNull();
  });
});
