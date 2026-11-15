// @vitest-environment happy-dom
// src/scripts/inline-edit/index.ts (cuándo se activa el editor) y browser.ts (adaptadores del navegador).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { editableLang } from '../../../src/scripts/inline-edit/editor';
import { browser } from '../../../src/scripts/inline-edit/browser';
import { fakeServer, settle } from './helpers';

describe('editableLang()', () => {
  it('solo en las páginas bajo /es/, /en/, /uk/ y con el idioma de la página', () => {
    expect(editableLang('es', '/es/')).toBe('es');
    expect(editableLang('uk', '/uk/fotografa/malaga/')).toBe('uk');
    expect(editableLang('en', '/en')).toBe('en');
    expect(editableLang('es', '/')).toBeNull();
    expect(editableLang('es', '/admin/')).toBeNull();
    expect(editableLang('es', '/panel')).toBeNull();
    expect(editableLang('ru', '/retrit-po-retushi/')).toBeNull();
    expect(editableLang('es', '/espanol/')).toBeNull();
    expect(editableLang('', '/es/')).toBeNull();
  });
});

describe('index.ts (lo carga site.ts con import())', () => {
  afterEach(() => { document.querySelectorAll('.mk-bar, .mk-panel, #mk-edit-styles').forEach((el) => el.remove()); });

  const importEntry = async (path: string, lang: string) => {
    fakeServer();
    document.documentElement.lang = lang;
    history.replaceState(null, '', path);
    document.body.innerHTML = '<h1 data-cms="home:hero.title">Hola</h1>';
    vi.resetModules();
    await import('../../../src/scripts/inline-edit/index');
    await settle();
  };

  it('en una página del sitio arranca el editor', async () => {
    await importEntry('/es/?editar', 'es');
    expect(document.querySelector('.mk-bar')).not.toBeNull();
    expect(document.body.classList.contains('mk-editing')).toBe(true);
    expect(document.querySelectorAll('#mk-edit-styles')).toHaveLength(1); // sus estilos llegan con él, no en cada página
  });

  it('fuera de las páginas del sitio no hace nada', async () => {
    await importEntry('/panel?editar', 'es');
    expect(document.querySelector('.mk-bar')).toBeNull();
    expect(document.querySelector('#mk-edit-styles')).toBeNull();
    expect(sessionStorage.getItem('mk-edit')).toBeNull();
  });
});

describe('browser (adaptadores)', () => {
  it('makeEditable: «plaintext-only» si el navegador lo admite', () => {
    const el = document.createElement('p');
    browser.makeEditable(el);
    expect(el.contentEditable).toBe('plaintext-only');
  });

  it('makeEditable: si no lo admite (lanza o lo ignora), contentEditable normal', () => {
    for (const reject of ['throw', 'ignore']) {
      const el = document.createElement('p');
      let value = 'inherit';
      Object.defineProperty(el, 'contentEditable', {
        get: () => value,
        set: (v: string) => {
          if (v === 'plaintext-only') {
            if (reject === 'throw') throw new SyntaxError('valor no válido');
            return;
          }
          value = v;
        },
      });
      browser.makeEditable(el);
      expect(value, reject).toBe('true');
    }
  });

  it('placeCaret sin coordenadas: el cursor al final del texto', () => {
    const el = document.createElement('p');
    el.textContent = 'Hola';
    document.body.append(el);
    browser.placeCaret(el);
    const range = getSelection()!.getRangeAt(0);
    expect(range.collapsed).toBe(true);
    expect(el.contains(range.startContainer)).toBe(true);
    expect(range.startOffset).toBe(el.childNodes.length);
  });

  it('placeCaret con coordenadas fuera del texto: también al final', () => {
    const el = document.createElement('p');
    el.textContent = 'Hola';
    const other = document.createElement('p');
    other.textContent = 'Otro';
    document.body.append(el, other);
    const doc = document as unknown as { caretRangeFromPoint?: (x: number, y: number) => Range };
    doc.caretRangeFromPoint = () => {
      const r = document.createRange();
      r.setStart(other.firstChild!, 1);
      return r;
    };
    browser.placeCaret(el, 5, 5);
    expect(el.contains(getSelection()!.getRangeAt(0).startContainer)).toBe(true);
    delete doc.caretRangeFromPoint;
  });

  it('placeCaret con coordenadas dentro del texto: justo ahí (caretPositionFromPoint)', () => {
    const el = document.createElement('p');
    el.textContent = 'Hola mundo';
    document.body.append(el);
    const doc = document as unknown as { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } };
    doc.caretPositionFromPoint = () => ({ offsetNode: el.firstChild!, offset: 3 });
    browser.placeCaret(el, 5, 5);
    const range = getSelection()!.getRangeAt(0);
    expect([range.startContainer, range.startOffset]).toEqual([el.firstChild, 3]);
    delete doc.caretPositionFromPoint;
  });

  it('insertText escribe con execCommand (conserva el «deshacer» del navegador)', () => {
    const exec = vi.fn(() => true);
    (document as unknown as { execCommand: typeof exec }).execCommand = exec;
    browser.insertText('\n');
    expect(exec).toHaveBeenCalledWith('insertText', false, '\n');
    delete (document as unknown as { execCommand?: unknown }).execCommand;
  });
});
