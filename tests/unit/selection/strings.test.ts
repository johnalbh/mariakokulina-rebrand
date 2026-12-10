// Textos de la preselección y del aviso de las fotos (src/i18n/strings.ts → selection, protect). Que existan en
// todos los idiomas lo comprueba tests/unit/i18n/strings.test.ts; aquí, lo que los scripts esperan de ellos.
import { describe, expect, it } from 'vitest';
import { LANGS } from '../../../src/i18n';
import { strings } from '../../../src/i18n/strings';
import { rich } from '../../../src/lib/cms/format';
import { countText, sayCount } from '../../../src/lib/selection/summary';

describe.each(LANGS)('selection (%s)', (lang) => {
  const s = strings(lang).selection;

  it('el mensaje de WhatsApp lleva cuántas fotos (y álbumes) y el enlace, una vez cada uno', () => {
    expect(s.waText.match(/\{n\}/g)).toHaveLength(1);
    expect(s.waText.match(/\{url\}/g)).toHaveLength(1);
    // El enlace en su propia línea: WhatsApp lo convierte en enlace pulsable
    expect(s.waText).toMatch(/\n\{url\}$/);
  });

  it('cuenta fotos y álbumes con una palabra para cada forma del plural («1 álbum · 3 fotos»)', () => {
    for (const n of [0, 1, 2, 3, 5, 11, 21, 22, 25]) {
      expect(sayCount(n, s.countWords.photo, lang)).toMatch(new RegExp(`^${n} \\S+$`));
      expect(sayCount(n, s.countWords.album, lang)).toMatch(new RegExp(`^${n} \\S+$`));
    }
    expect(countText([{ album: 'a' }, {}, {}], s.countWords, lang)).toMatch(/^1 \S+ · 2 \S+$/);
    expect(countText([], s.countWords, lang)).toMatch(/^0 \S+$/);
  });

  it('los títulos destacan una palabra (*…*) y nada más', () => {
    for (const title of [s.title, s.sharedTitle(''), s.sharedTitle('Ana')]) {
      expect(title.match(/\*/g), title).toHaveLength(2);
      expect(rich(title)).toMatch(/<em>[^<]+<\/em>/);
    }
    expect(s.sharedTitle('Ana')).toContain('*Ana*');
  });

  it('cada botón con dos estados tiene textos distintos para guardada y sin guardar', () => {
    expect(s.like).not.toBe(s.liked);
    expect(s.likeCta).not.toBe(s.likedCta);
    expect(s.likeCtaShort).not.toBe(s.likedCtaShort);
    expect(s.clickToSave).not.toBe(s.clickToRemove);
    expect(s.likeAlbum).not.toBe(s.likedAlbum);
    expect(s.clear).not.toBe(s.clearConfirm);
  });

  it('la versión corta del botón del visor es más corta que la larga', () => {
    expect(s.likeCtaShort.length).toBeLessThan(s.likeCta.length);
    expect(s.likedCtaShort.length).toBeLessThan(s.likedCta.length);
  });
});

describe.each(LANGS)('protect (%s)', (lang) => {
  it('el aviso nombra a Maria con ©', () => {
    expect(strings(lang).protect.notice).toMatch(/^© /);
  });
});
