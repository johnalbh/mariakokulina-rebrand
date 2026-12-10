// Estilos de la web pública (src/styles/index.css y sus partes): lo que usan las páginas públicas tiene que
// estar en ellos, no solo en admin.css (que cargan únicamente /admin y /admin/seo).
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const STYLES = resolve(__dirname, '../../../src/styles');
const read = (file: string) => readFileSync(resolve(STYLES, file), 'utf8');
/** El CSS de la web pública: index.css con sus @import, en orden. */
const publicCss = () =>
  [...read('index.css').matchAll(/@import '\.\/([^']+)'/g)].map((m) => read(m[1])).join('\n');

/** Las reglas del CSS, con las @-reglas (@media…) que las envuelven. */
function cssRules(css: string): { at: string[]; selector: string; body: string }[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const out: { at: string[]; selector: string; body: string }[] = [];
  const at: string[] = [];
  let head = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{') {
      const name = head.split(';').pop()!.trim();
      head = '';
      if (name.startsWith('@')) { at.push(name); continue; }
      const close = text.indexOf('}', i);
      out.push({ at: [...at], selector: name, body: text.slice(i + 1, close) });
      i = close;
    } else if (c === '}') {
      at.pop();
      head = '';
    } else {
      head += c;
    }
  }
  return out;
}

describe('estilos de la web pública', () => {
  it('en pantallas táctiles nada aparece con :hover (en el iPhone, el primer toque solo «pasaba por encima»: el álbum o la foto no se abrían hasta el segundo)', () => {
    const reveals = /(?:^|;)\s*(?:opacity:\s*1\b|visibility:\s*visible)/;
    const offenders = cssRules(publicCss())
      .filter((r) => r.selector.includes(':hover') && reveals.test(r.body) && !r.at.some((a) => /\(hover:\s*hover\)/.test(a)))
      .map((r) => r.selector);
    expect(offenders).toEqual([]);
  });

  it('el lector de reglas ve las @media que envuelven cada regla', () => {
    expect(cssRules('.a { color: red } @media (hover: hover) { .b:hover .c { opacity: 1; } }')).toEqual([
      { at: [], selector: '.a', body: ' color: red ' },
      { at: ['@media (hover: hover)'], selector: '.b:hover .c', body: ' opacity: 1; ' },
    ]);
  });

  it('carrusel del móvil: solo las fotos guardadas llevan su ♡ (en la esquina; tocarlo la quita)', () => {
    const css = publicCss();
    expect(css).toMatch(/\.album:not\(\.is-grid\) \.album-cell:not\(\.is-saved\) \.album-heart \{ display: none; \}/);
    expect(css).not.toMatch(/\.album:not\(\.is-grid\) \.album-heart \{ display: none; \}/);
  });

  it('el carrusel del móvil solo se desplaza de lado (con overflow-x: auto, el vertical sería «auto» y se perdía el gesto de lado)', () => {
    const gallery = cssRules(publicCss()).find((r) => r.selector === '.album:not(.is-grid) .album-gallery');
    expect(gallery?.body).toMatch(/overflow-x: auto;/);
    expect(gallery?.body).toMatch(/overflow-y: hidden;/);
  });

  it('tocar una foto (carrusel, rejilla o visor) no la vela de gris en el iPhone ni la selecciona', () => {
    const rules = cssRules(publicCss());
    for (const selector of ['.album-photo', '.alb-lb-stage']) {
      const body = rules.filter((r) => r.selector === selector && !r.at.length).map((r) => r.body).join(';');
      expect(body, selector).toMatch(/-webkit-tap-highlight-color: transparent/);
      expect(body, selector).toMatch(/(^|[\s;])user-select: none/);
    }
  });

  it('los corazones se animan solo con transform y opacity, con curvas (sin tramos lineales a tirones), en su propia capa', () => {
    const rules = cssRules(publicCss());
    for (const name of ['sel-beat', 'sel-burst']) {
      const frames = rules.filter((r) => r.at.includes(`@keyframes ${name}`));
      expect(frames.length, name).toBeGreaterThan(2);
      const props = new Set(frames.flatMap((f) => [...f.body.matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1])));
      expect([...props].sort(), name).toEqual(['animation-timing-function', 'opacity', 'transform'].filter((p) => props.has(p)));
      expect(props.has('animation-timing-function'), name).toBe(true);
    }
    expect(rules.filter((r) => /animation: sel-(burst|beat)\b[^;]*\blinear\b/.test(r.body))).toEqual([]);
    expect(rules.find((r) => r.selector === '.alb-lb-burst, .album-burst')?.body).toMatch(/will-change: transform, opacity/);
  });

  it('el número de las miniaturas (.alb-num, visor y rejilla) tiene su estilo base fuera de admin.css', () => {
    // Antes solo estaba en admin.css: en la web, los números del visor salían sin formato
    expect(publicCss()).toMatch(/(^|\n)\.alb-num \{[^}]*position: absolute/);
  });

  it('las vistas del álbum en el móvil (carrusel con puntos, ♡ y nº de la foto) están en la web pública', () => {
    const css = publicCss();
    for (const rule of ['.album-views', '.album-post-bar', '.album-dots', '.album-post-like', '.album-post-count', '.album-scroll-hint', '.album-chapter-arrow', '.album-burst', '.album-tap-hint', '.alb-lb-reel', '.alb-lb-slide', '.alb-lb-swipe', '.alb-lb-count', '.pf-new']) {
      expect(css, rule).toContain(rule);
    }
  });
});
