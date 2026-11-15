// @vitest-environment happy-dom
// src/scripts/inline-edit/field.ts (textos de la página y sus nombres) y text.ts (leer lo escrito).
import { describe, expect, it } from 'vitest';
import { HINTS, collectFields, fieldLabel, kindOf, mainFile, parseRef, refOf } from '../../../src/scripts/inline-edit/field';
import { oneLine, readText } from '../../../src/scripts/inline-edit/text';

const html = (s: string) => {
  const div = document.createElement('div');
  div.innerHTML = s;
  return div;
};

describe('referencias', () => {
  it('parseRef/refOf: «archivo:ruta» ida y vuelta (la ruta puede llevar más «:»)', () => {
    expect(parseRef('cities/malaga:spots.2.name')).toEqual({ file: 'cities/malaga', path: 'spots.2.name' });
    expect(refOf({ file: 'home', path: 'hero.title' })).toBe('home:hero.title');
    expect(parseRef('home:a:b')).toEqual({ file: 'home', path: 'a:b' });
  });

  it('kindOf: el data-cms-kind válido o «plain»', () => {
    const root = html('<p data-cms-kind="rich"></p><p data-cms-kind="paras"></p><p></p><p data-cms-kind="html"></p>');
    expect([...root.children].map((el) => kindOf(el as HTMLElement))).toEqual(['rich', 'paras', 'plain', 'plain']);
  });
});

describe('collectFields() / mainFile()', () => {
  const root = html(`
    <h1 data-cms="home:hero.title"></h1>
    <span data-cms="testimonials:title"></span><span data-cms="testimonials:title"></span><span data-cms="testimonials:label"></span>
    <p data-cms="home:about.body"></p>
    <p data-cms="settings:footerTagline"></p>
    <p>sin cms</p>`);

  it('agrupa los elementos que muestran el mismo texto', () => {
    const fields = collectFields(root);
    expect([...fields.keys()]).toEqual(['home:hero.title', 'testimonials:title', 'testimonials:label', 'home:about.body', 'settings:footerTagline']);
    expect(fields.get('testimonials:title')).toMatchObject({ file: 'testimonials', path: 'title' });
    expect(fields.get('testimonials:title')!.els).toHaveLength(2);
  });

  it('el archivo principal es el que más textos tiene, sin contar pie ni testimonios', () => {
    expect(mainFile(collectFields(root).values())).toBe('home');
    expect(mainFile(collectFields(html('<p data-cms="testimonials:title"></p>')).values())).toBeUndefined();
    expect(mainFile([])).toBeUndefined();
  });
});

describe('fieldLabel()', () => {
  it('nombra el texto como lo ve Maria', () => {
    expect(fieldLabel('home', 'hero.title')).toBe('Portada · Título');
    expect(fieldLabel('home', 'faq.items.2.q')).toBe('Preguntas frecuentes · Pregunta nº 3');
    expect(fieldLabel('cities/malaga', 'spots.1.blurb')).toBe('Ciudad Malaga · Rincones favoritos · Descripción nº 2');
    expect(fieldLabel('cities/ronda', 'intro')).toBe('Ciudad Ronda · Texto de presentación');
    expect(fieldLabel('testimonials', 'items.0.quote')).toBe('Testimonios · Testimonio nº 1');
    expect(fieldLabel('settings', 'footerTagline')).toBe('Pie de página · Frase del pie de página');
    expect(fieldLabel('home', 'intro.highlights.2')).toBe('Presentación · Dato destacado nº 3');
  });

  it('lo que no conoce lo deja con su nombre técnico', () => {
    expect(fieldLabel('weddings', 'nuevo.campo')).toBe('campo');
  });

  it('hay una pista para cada tipo de texto', () => {
    expect(Object.keys(HINTS)).toEqual(['plain', 'rich', 'paras']);
  });
});

describe('readText()', () => {
  it('texto plano tal cual', () => {
    expect(readText(html('En el *idioma*\nde tus emociones'))).toBe('En el *idioma*\nde tus emociones');
  });

  it('<br> y bloques <div>/<p> que mete el navegador son saltos de línea', () => {
    expect(readText(html('Uno<br>Dos'))).toBe('Uno\nDos');
    expect(readText(html('Uno<div>Dos</div><div>Tres</div>'))).toBe('Uno\nDos\nTres');
    expect(readText(html('Uno<div><br></div><div>Dos</div>'))).toBe('Uno\n\nDos');
    expect(readText(html('<div>Uno</div><p>Dos</p>'))).toBe('Uno\nDos');
  });

  it('el formato pegado o escrito (<b>, <span>) se queda solo en su texto', () => {
    expect(readText(html('Hola <b>mundo</b> <span>!</span>'))).toBe('Hola mundo !');
  });
});

describe('oneLine()', () => {
  it('cambia cada salto (y sus espacios) por un espacio', () => {
    expect(oneLine('Bodas\n  en la playa\r\n')).toBe('Bodas en la playa ');
    expect(oneLine('sin saltos')).toBe('sin saltos');
  });
});
