// Catálogo de sesiones: invariantes de los datos y búsquedas.
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LANGS } from '../../../src/i18n';
import {
  CURRENCY,
  SESSION_TYPES,
  TRANSACTIONAL_SESSIONS,
  WEDDING_SESSION,
  getSessionBySlug,
  sessionName,
} from '../../../src/lib/booking/sessionTypes';
import { localized } from '../../../src/lib/booking/i18n';
import type { Lang } from '../../../src/lib/booking/types';

describe('catálogo de sesiones', () => {
  it('no repite ids ni slugs (el slug identifica la sesión en /api/checkout)', () => {
    const ids = SESSION_TYPES.map((s) => s.id);
    const slugs = SESSION_TYPES.map((s) => s.slug);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it.each(SESSION_TYPES.map((s) => [s.slug, s] as const))('%s: precios coherentes (señal > 0 y menor que el precio)', (_, s) => {
    expect(s.deposit_amount).toBeGreaterThan(0);
    expect(s.deposit_amount).toBeLessThan(s.base_price);
    expect(Number.isInteger(s.deposit_amount * 100)).toBe(true);
  });

  it.each(SESSION_TYPES.map((s) => [s.slug, s] as const))('%s: tiene nombre y descripción en todos los idiomas', (_, s) => {
    for (const lang of LANGS) {
      expect(s.name_i18n[lang]?.trim()).toBeTruthy();
      expect(s.blurb_i18n[lang]?.trim()).toBeTruthy();
    }
  });

  it.each(SESSION_TYPES.map((s) => [s.slug, s.photo] as const))('%s: la foto existe en public/', (_, photo) => {
    expect(photo.startsWith('/')).toBe(true);
    expect(existsSync(join(process.cwd(), 'public', photo))).toBe(true);
  });

  it('las plazas limitadas son un número positivo o null', () => {
    for (const s of SESSION_TYPES) {
      if (s.slots_remaining !== null) expect(s.slots_remaining).toBeGreaterThan(0);
    }
  });

  it('cobra en euros', () => {
    expect(CURRENCY).toBe('eur');
  });
});

describe('boda y sesiones transaccionales', () => {
  it('la boda es consultiva, pide videollamada y está en el catálogo', () => {
    expect(WEDDING_SESSION.slug).toBe('boda');
    expect(WEDDING_SESSION.category).toBe('consultative');
    expect(WEDDING_SESSION.requires_connection_call).toBe(true);
    expect(SESSION_TYPES).toContain(WEDDING_SESSION);
  });

  it('/reservar ofrece todas las transaccionales y ninguna consultiva', () => {
    expect(TRANSACTIONAL_SESSIONS.length).toBeGreaterThan(0);
    expect(TRANSACTIONAL_SESSIONS).not.toContain(WEDDING_SESSION);
    expect(TRANSACTIONAL_SESSIONS.every((s) => s.category === 'transactional' && !s.requires_connection_call)).toBe(true);
    expect(TRANSACTIONAL_SESSIONS.length + 1).toBe(SESSION_TYPES.length);
  });

  it('mantiene el orden del catálogo (familia primero, boda al final)', () => {
    expect(SESSION_TYPES[0].slug).toBe('familia');
    expect(SESSION_TYPES.at(-1)).toBe(WEDDING_SESSION);
  });
});

describe('getSessionBySlug', () => {
  it('encuentra cada sesión por su slug', () => {
    for (const s of SESSION_TYPES) expect(getSessionBySlug(s.slug)).toBe(s);
  });

  it('devuelve undefined para slugs desconocidos, ids o mayúsculas', () => {
    expect(getSessionBySlug('nope')).toBeUndefined();
    expect(getSessionBySlug('')).toBeUndefined();
    expect(getSessionBySlug('family')).toBeUndefined(); // es el id, no el slug
    expect(getSessionBySlug('BODA')).toBeUndefined();
  });
});

describe('nombres localizados', () => {
  it('sessionName da el nombre en el idioma pedido', () => {
    expect(sessionName(WEDDING_SESSION, 'es')).toBe('Boda');
    expect(sessionName(WEDDING_SESSION, 'en')).toBe('Wedding');
    expect(sessionName(WEDDING_SESSION, 'uk')).toBe('Весілля');
  });

  it('localized cae al español con un idioma que no existe', () => {
    expect(localized({ es: 'hola', en: 'hi', uk: 'привіт' }, 'ru' as Lang)).toBe('hola');
  });
});
