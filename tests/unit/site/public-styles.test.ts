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

describe('estilos de la web pública', () => {
  it('el número de las miniaturas (.alb-num, visor y rejilla) tiene su estilo base fuera de admin.css', () => {
    // Antes solo estaba en admin.css: en la web, los números del visor salían sin formato
    expect(publicCss()).toMatch(/(^|\n)\.alb-num \{[^}]*position: absolute/);
  });

  it('las vistas del álbum en el móvil (carrusel con puntos, ♡ y nº de la foto) están en la web pública', () => {
    const css = publicCss();
    for (const rule of ['.album-views', '.album-post-bar', '.album-dots', '.album-post-like', '.album-post-count', '.album-scroll-hint', '.album-chapter-arrow', '.album-expand', '.album-burst', '.album-tap-hint', '.alb-lb-reel', '.alb-lb-slide', '.alb-lb-swipe', '.alb-lb-count', '.pf-new']) {
      expect(css, rule).toContain(rule);
    }
  });
});
