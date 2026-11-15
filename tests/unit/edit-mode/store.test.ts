// @vitest-environment happy-dom
// src/scripts/inline-edit/store.ts: cambios pendientes en localStorage (rebase tras guardar, varias pestañas).
import { describe, expect, it, vi } from 'vitest';
import { createPendingStore, PENDING_KEY } from '../../../src/scripts/inline-edit/store';
import { safeStorage } from '../../../src/scripts/inline-edit/storage';

const stored = () => JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null');
const otherTabWrites = (data: unknown) => {
  localStorage.setItem(PENDING_KEY, JSON.stringify(data));
  window.dispatchEvent(new StorageEvent('storage', { key: PENDING_KEY }));
};

describe('pendientes', () => {
  it('set guarda valor y base; get/has/list/count lo leen', () => {
    const p = createPendingStore();
    p.set('home', 'hero.title', 'es', 'Nuevo', 'Viejo');
    expect(p.get('home', 'hero.title', 'es')).toEqual({ value: 'Nuevo', base: 'Viejo' });
    expect(p.has('home', 'hero.title')).toBe(true);
    expect(p.has('home', 'hero.label')).toBe(false);
    expect(p.list()).toEqual([{ file: 'home', path: 'hero.title', lang: 'es', value: 'Nuevo', base: 'Viejo' }]);
    expect(p.count()).toBe(1);
    expect(stored()).toEqual({ home: { 'hero.title': { es: { value: 'Nuevo', base: 'Viejo' } } } });
  });

  it('la base es la del primer cambio (lo que Maria vio al empezar), aunque siga escribiendo', () => {
    const p = createPendingStore();
    p.set('home', 'hero.title', 'es', 'A', 'Original');
    p.set('home', 'hero.title', 'es', 'AB', 'Otra base');
    expect(p.get('home', 'hero.title', 'es')).toEqual({ value: 'AB', base: 'Original' });
  });

  it('volver al valor guardado deja de estar pendiente y no deja contenedores vacíos', () => {
    const p = createPendingStore();
    p.set('home', 'hero.title', 'es', 'A', 'Original');
    p.set('home', 'hero.title', 'es', 'Original', 'Original');
    expect(p.count()).toBe(0);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('drop quita un idioma; los demás siguen', () => {
    const p = createPendingStore();
    p.set('home', 'hero.title', 'es', 'A', 'a');
    p.set('home', 'hero.title', 'en', 'B', 'b');
    p.drop('home', 'hero.title', 'es');
    expect(p.list().map((c) => c.lang)).toEqual(['en']);
    p.drop('home', 'hero.title', 'en');
    p.drop('home', 'nada', 'en');
    expect(stored()).toBeNull();
  });

  it('rebase: si sigue siendo lo guardado deja de estar pendiente; si cambió entretanto, cambia su base', () => {
    const p = createPendingStore();
    p.set('home', 'a', 'es', 'Enviado', 'x');
    p.set('home', 'b', 'es', 'Escrito después', 'x');
    p.rebase('home', 'a', 'es', 'Enviado');
    p.rebase('home', 'b', 'es', 'Lo que se guardó');
    p.rebase('home', 'c', 'es', 'nada pendiente');
    expect(p.list()).toEqual([{ file: 'home', path: 'b', lang: 'es', value: 'Escrito después', base: 'Lo que se guardó' }]);
  });

  it('clear borra todo', () => {
    const p = createPendingStore();
    p.set('home', 'a', 'es', 'x', 'y');
    p.clear();
    expect(p.count()).toBe(0);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('se conservan entre cargas de página (localStorage)', () => {
    createPendingStore().set('cities/malaga', 'spots.2.name', 'uk', 'Сад', 'Сади');
    expect(createPendingStore().list()).toEqual([{ file: 'cities/malaga', path: 'spots.2.name', lang: 'uk', value: 'Сад', base: 'Сади' }]);
  });
});

describe('varias pestañas', () => {
  it('antes de cada cambio relee: no pisa lo que guardó otra pestaña', () => {
    const p = createPendingStore();
    p.set('home', 'a', 'es', 'de esta pestaña', 'x');
    localStorage.setItem(PENDING_KEY, JSON.stringify({ ...stored(), weddings: { 'hero.title': { en: { value: 'other tab', base: 'y' } } } }));
    p.set('home', 'b', 'es', 'otro', 'x');
    expect(Object.keys(stored()).sort()).toEqual(['home', 'weddings']);
    p.drop('home', 'a', 'es');
    p.rebase('home', 'b', 'es', 'otro');
    expect(stored()).toEqual({ weddings: { 'hero.title': { en: { value: 'other tab', base: 'y' } } } });
  });

  it('el evento storage de otra pestaña actualiza los datos y avisa a los suscritos', () => {
    const p = createPendingStore();
    const listener = vi.fn();
    const unsubscribe = p.subscribe(listener);
    otherTabWrites({ home: { a: { es: { value: 'v', base: 'b' } } } });
    expect(p.get('home', 'a', 'es')).toEqual({ value: 'v', base: 'b' });
    expect(listener).toHaveBeenCalledTimes(1);

    window.dispatchEvent(new StorageEvent('storage', { key: 'otra-clave' }));
    expect(listener).toHaveBeenCalledTimes(1);

    unsubscribe();
    otherTabWrites({});
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('datos dañados o sin almacenamiento', () => {
  it('JSON roto → sin pendientes (el editor no se rompe)', () => {
    localStorage.setItem(PENDING_KEY, '{roto');
    expect(createPendingStore().list()).toEqual([]);
  });

  it('descarta lo que no tiene la forma esperada (idiomas raros, valores que no son texto)', () => {
    localStorage.setItem(PENDING_KEY, JSON.stringify({
      home: {
        'hero.title': { es: { value: 'ok', base: 'b' }, fr: { value: 'x', base: 'y' }, en: { value: 1, base: 'y' }, uk: null },
        'hero.label': 'no es un objeto',
      },
      weddings: null,
      settings: [],
    }));
    expect(createPendingStore().list()).toEqual([{ file: 'home', path: 'hero.title', lang: 'es', value: 'ok', base: 'b' }]);
    localStorage.setItem(PENDING_KEY, '[1,2]');
    expect(createPendingStore().list()).toEqual([]);
    localStorage.setItem(PENDING_KEY, 'null');
    expect(createPendingStore().list()).toEqual([]);
  });

  it('sin localStorage (modo privado) funciona en memoria mientras dure la página', () => {
    const broken = safeStorage(() => { throw new DOMException('denegado', 'SecurityError'); });
    const p = createPendingStore(broken);
    expect(p.count()).toBe(0);
    p.set('home', 'a', 'es', 'x', 'y');
    p.clear();
    expect(p.count()).toBe(0);
  });
});
