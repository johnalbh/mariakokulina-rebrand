// src/lib/cms/format.ts: elegir idioma, escapar y formatear textos del CMS (lo comparten servidor y editor).
import { describe, expect, it } from 'vitest';
import { esc, isLocalized, paragraphs, rich, textHtml, tr, TEXT_KINDS } from '../../../src/lib/cms/format';

describe('tr()', () => {
  it('devuelve el texto del idioma pedido, sin espacios alrededor', () => {
    expect(tr({ es: ' Hola ', en: 'Hello', uk: 'Привіт' }, 'uk')).toBe('Привіт');
    expect(tr({ es: ' Hola ', en: 'Hello', uk: 'Привіт' }, 'es')).toBe('Hola');
  });

  it('si el idioma está vacío cae al español, y si tampoco hay, al inglés', () => {
    expect(tr({ es: 'Hola', en: 'Hello', uk: '' }, 'uk')).toBe('Hola');
    expect(tr({ es: 'Hola', en: 'Hello', uk: '   ' }, 'uk')).toBe('Hola');
    expect(tr({ es: '', en: 'Hello', uk: '' }, 'uk')).toBe('Hello');
    expect(tr({ en: 'Hello' }, 'es')).toBe('Hello');
  });

  it('tolera campos vacíos, null o idiomas en null (YAML «~»)', () => {
    expect(tr(undefined, 'es')).toBe('');
    expect(tr(null, 'en')).toBe('');
    expect(tr({}, 'es')).toBe('');
    expect(tr({ es: null, en: 'Hi' } as never, 'es')).toBe('Hi');
  });
});

describe('esc()', () => {
  it('escapa & < > " para contenido HTML', () => {
    expect(esc('<script>alert("x")</script> & co')).toBe('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; co');
  });

  it('no escapa la comilla simple (solo es para contenido, no para atributos)', () => {
    expect(esc("l'amour")).toBe("l'amour");
  });

  it('escapa una sola vez (no reescapa entidades ya escritas por Maria como texto)', () => {
    expect(esc('&amp;')).toBe('&amp;amp;');
  });
});

describe('rich()', () => {
  it('convierte *palabra* en <em> y los saltos de línea en <br>', () => {
    expect(rich('En el *idioma*\nde tus emociones')).toBe('En el <em>idioma</em><br>de tus emociones');
    expect(rich('a\r\nb')).toBe('a<br>b');
  });

  it('admite varios énfasis y deja un asterisco suelto tal cual', () => {
    expect(rich('*uno* y *dos*')).toBe('<em>uno</em> y <em>dos</em>');
    expect(rich('5* estrellas')).toBe('5* estrellas');
    expect(rich('**')).toBe('**');
  });

  it('escapa el HTML antes de añadir el suyo (XSS)', () => {
    expect(rich('*<img src=x onerror=alert(1)>*')).toBe('<em>&lt;img src=x onerror=alert(1)&gt;</em>');
    expect(rich('<b>no</b>')).toBe('&lt;b&gt;no&lt;/b&gt;');
  });

  it('quita los espacios y saltos de los extremos', () => {
    expect(rich('\n  Hola *tú*  \n')).toBe('Hola <em>tú</em>');
  });
});

describe('paragraphs()', () => {
  it('parte por líneas en blanco (con espacios o \\r\\n) y quita los vacíos', () => {
    expect(paragraphs('Uno.\n\nDos.\n \nTres.\r\n\r\nCuatro.')).toEqual(['Uno.', 'Dos.', 'Tres.', 'Cuatro.']);
    expect(paragraphs('\n\nSolo\n\n\n\n')).toEqual(['Solo']);
    expect(paragraphs('')).toEqual([]);
  });

  it('un salto de línea simple no parte el párrafo', () => {
    expect(paragraphs('línea 1\nlínea 2')).toEqual(['línea 1\nlínea 2']);
  });
});

describe('textHtml()', () => {
  it('plain: solo escapa', () => {
    expect(textHtml('plain', 'a *b* <c>')).toBe('a *b* &lt;c&gt;');
  });

  it('rich: énfasis y saltos', () => {
    expect(textHtml('rich', 'a *b*\nc')).toBe('a <em>b</em><br>c');
  });

  it('paras: un <p> escapado por párrafo', () => {
    expect(textHtml('paras', 'Uno <b>\n\nDos')).toBe('<p>Uno &lt;b&gt;</p><p>Dos</p>');
    expect(textHtml('paras', '   ')).toBe('');
  });

  it('cubre todos los tipos declarados', () => {
    expect(TEXT_KINDS).toEqual(['plain', 'rich', 'paras']);
  });
});

describe('isLocalized()', () => {
  it('reconoce un campo traducido de Keystatic', () => {
    expect(isLocalized({ es: 'a', en: 'b', uk: 'c' })).toBe(true);
    expect(isLocalized({ es: 'solo español' })).toBe(true);
    expect(isLocalized({ es: 'a', en: null, uk: undefined })).toBe(true);
  });

  it('rechaza lo que no es un texto en idiomas', () => {
    expect(isLocalized(null)).toBe(false);
    expect(isLocalized('texto')).toBe(false);
    expect(isLocalized(['es'])).toBe(false);
    expect(isLocalized({})).toBe(false);
    expect(isLocalized({ es: 'a', fr: 'b' })).toBe(false);
    expect(isLocalized({ title: { es: 'a' } })).toBe(false);
    expect(isLocalized({ es: { title: 'a' } })).toBe(false);
    expect(isLocalized({ es: 1 })).toBe(false);
  });
});
