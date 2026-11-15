// @vitest-environment happy-dom
// src/scripts/inline-edit/values.ts (guardado → pendiente → visible) y page.ts (pintar y marcar los textos).
import { describe, expect, it } from 'vitest';
import { createValues } from '../../../src/scripts/inline-edit/values';
import { createPage } from '../../../src/scripts/inline-edit/page';
import { createPendingStore } from '../../../src/scripts/inline-edit/store';
import { collectFields } from '../../../src/scripts/inline-edit/field';

const NBSP = String.fromCharCode(0x00a0);
const docs = () => ({
  home: { hero: { title: { es: 'Hola *tú*', en: 'Hi *you*', uk: '' } }, list: ['no es texto'] },
});
const TITLE = { file: 'home', path: 'hero.title' };

const setup = (lang: 'es' | 'en' | 'uk' = 'es') => {
  const pending = createPendingStore();
  const values = createValues(lang, pending);
  values.load(docs());
  return { pending, values };
};

describe('createValues()', () => {
  it('saved: lo guardado, o vacío si no existe o no es un texto', () => {
    const { values } = setup();
    expect(values.saved(TITLE, 'en')).toBe('Hi *you*');
    expect(values.saved(TITLE, 'uk')).toBe('');
    expect(values.saved({ file: 'home', path: 'nope' }, 'es')).toBe('');
    expect(values.saved({ file: 'home', path: 'list' }, 'es')).toBe('');
    expect(values.saved({ file: 'weddings', path: 'hero.title' }, 'es')).toBe('');
  });

  it('valueOf: el pendiente manda sobre lo guardado', () => {
    const { values, pending } = setup();
    pending.set('home', 'hero.title', 'en', 'Pending', 'Hi *you*');
    expect(values.valueOf(TITLE, 'en')).toBe('Pending');
    expect(values.valueOf(TITLE, 'es')).toBe('Hola *tú*');
  });

  it('shown: el idioma de la página o, si está vacío, el español', () => {
    expect(setup('en').values.shown(TITLE)).toBe('Hi *you*');
    expect(setup('uk').values.shown(TITLE)).toBe('Hola *tú*');
  });

  it('edit limpia lo escrito igual que el servidor y lo compara con lo guardado', () => {
    const { values, pending } = setup();
    values.edit(TITLE, 'es', `Hola${NBSP}*tú*  \r\n`);
    expect(pending.count()).toBe(0);
    values.edit(TITLE, 'es', 'Adiós\r\n');
    expect(pending.get('home', 'hero.title', 'es')).toEqual({ value: 'Adiós', base: 'Hola *tú*' });
    expect(values.isDirty(TITLE)).toBe(true);
  });

  it('set no limpia (Esc devuelve exactamente lo que había)', () => {
    const { values, pending } = setup();
    values.set(TITLE, 'es', 'Con espacio final ');
    expect(pending.get('home', 'hero.title', 'es')!.value).toBe('Con espacio final ');
  });

  it('markSaved cambia la base guardada (y nada si el texto no existe)', () => {
    const { values } = setup();
    values.markSaved(TITLE, 'uk', 'Привіт');
    values.markSaved({ file: 'home', path: 'nope' }, 'es', 'x');
    expect(values.saved(TITLE, 'uk')).toBe('Привіт');
    expect(values.saved({ file: 'home', path: 'nope' }, 'es')).toBe('');
  });

  it('dropSaved quita solo los pendientes de esta página que ya están guardados', () => {
    const { values, pending } = setup();
    pending.set('home', 'hero.title', 'en', 'Hi *you*', 'Antes');
    pending.set('home', 'hero.title', 'es', 'Distinto', 'Hola *tú*');
    pending.set('weddings', 'hero.title', 'es', 'De otra página', 'x');
    values.dropSaved();
    expect(pending.list().map((c) => `${c.file}:${c.path}.${c.lang}`)).toEqual(['home:hero.title.es', 'weddings:hero.title.es']);
  });
});

describe('createPage()', () => {
  const render = () => {
    document.body.innerHTML = `
      <h1 id="a" data-cms="home:hero.title" data-cms-kind="rich">Hola <em>tú</em></h1>
      <span id="b" data-cms="home:hero.title">Hola *tú*</span>`;
    const { values, pending } = setup();
    const fields = collectFields(document);
    return { page: createPage(fields, values), pending, fields, a: document.getElementById('a')!, b: document.getElementById('b')! };
  };

  it('paint pinta cada elemento según su tipo y marca los cambiados', () => {
    const { page, pending, fields, a, b } = render();
    pending.set('home', 'hero.title', 'es', 'Nuevo *texto* <x>', 'Hola *tú*');
    page.paint(fields.get('home:hero.title')!);
    expect(a.innerHTML).toBe('Nuevo <em>texto</em> &lt;x&gt;');
    expect(b.innerHTML).toBe('Nuevo *texto* &lt;x&gt;');
    expect(a.classList.contains('mk-dirty') && b.classList.contains('mk-dirty')).toBe(true);
  });

  it('no repinta el elemento que se está escribiendo (pero sí lo marca)', () => {
    const { page, pending, a, b } = render();
    a.textContent = 'Escribiendo *ya*';
    pending.set('home', 'hero.title', 'es', 'Escribiendo *ya*', 'Hola *tú*');
    page.paintAll(a);
    expect(a.innerHTML).toBe('Escribiendo *ya*');
    expect(a.classList.contains('mk-dirty')).toBe(true);
    expect(b.innerHTML).toBe('Escribiendo *ya*');
  });

  it('si el HTML ya es ese no lo toca (no se pierde la selección ni el foco)', () => {
    const { page, fields, a } = render();
    const child = a.firstChild;
    page.paint(fields.get('home:hero.title')!);
    expect(a.firstChild).toBe(child);
  });

  it('marca en rojo los textos con conflicto y las quita todas', () => {
    const { page, a, b } = render();
    page.markConflicts([TITLE, { file: 'home', path: 'otro' }]);
    expect(a.classList.contains('mk-conflict') && b.classList.contains('mk-conflict')).toBe(true);
    page.clearConflicts();
    expect(document.querySelectorAll('.mk-conflict')).toHaveLength(0);
  });
});
