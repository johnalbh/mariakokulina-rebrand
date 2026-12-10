// @vitest-environment happy-dom
// Preselección en el navegador (src/scripts/selection/store.ts): guardar y quitar fotos, comentarios, nombre y
// mensaje en localStorage, avisos de cambio (también entre pestañas) y sin localStorage (memoria).
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LIMITS } from '../../../src/lib/selection/codec';
import { isolateListeners } from '../site/helpers';

type Store = typeof import('../../../src/scripts/selection/store');
const KEY = 'mk-selection';

isolateListeners();

/** Módulo nuevo en cada test: comprueba si hay localStorage al importarse. */
async function loadStore(): Promise<Store> {
  vi.resetModules();
  return import('../../../src/scripts/selection/store');
}

const A = { src: '/photos/albums/boda/a.jpg', thumb: '/photos/albums/boda/a-thumb.jpg', title: 'Boda' };
const B = { src: '/photos/albums/boda/b.jpg', title: 'Boda' };
const saved = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');

let store: Store;
beforeEach(async () => {
  store = await loadStore();
});

describe('guardar y quitar', () => {
  it('toggle añade la foto (true) y, si ya estaba, la quita (false)', () => {
    expect(store.toggle(A)).toBe(true);
    expect(store.isSelected(A.src)).toBe(true);
    expect(store.count()).toBe(1);
    expect(saved()).toEqual({ items: [A] });
    expect(store.toggle(A)).toBe(false);
    expect(store.isSelected(A.src)).toBe(false);
    expect(localStorage.getItem(KEY)).toBeNull(); // vacía: no deja nada guardado
  });

  it('un álbum entero se guarda y se quita aparte de su portada (que también puede estar guardada)', () => {
    const album = { ...A, album: 'boda-ana', count: 34 };
    expect(store.toggle(album)).toBe(true);
    expect(store.isAlbumSaved('boda-ana')).toBe(true);
    expect(store.isSelected(A.src)).toBe(false); // su portada no cuenta como foto guardada
    expect(store.toggle(A)).toBe(true);
    expect(store.count()).toBe(2);
    expect(store.toggle(album)).toBe(false); // otro toque al álbum: se va solo el álbum
    expect(store.isAlbumSaved('boda-ana')).toBe(false);
    expect(store.isSelected(A.src)).toBe(true);
  });

  it('remove y setNote van por la clave (la foto, o «album:<slug>»)', () => {
    const album = { ...A, album: 'boda-ana', count: 34 };
    store.toggle(A);
    store.toggle(album);
    store.setNote(album, 'Todo el álbum');
    expect(store.getSelection().items.map((it) => it.note)).toEqual([undefined, 'Todo el álbum']);
    store.remove('album:boda-ana');
    expect(store.getSelection().items).toEqual([A]);
    store.remove(A.src);
    expect(store.count()).toBe(0);
  });

  it('conserva el orden en que se guardaron', () => {
    store.toggle(B);
    store.toggle(A);
    expect(store.getSelection().items.map((it) => it.src)).toEqual([B.src, A.src]);
  });

  it(`no pasa de ${LIMITS.items} fotos`, () => {
    for (let i = 0; i < LIMITS.items; i++) store.toggle({ src: `/photos/${i}.jpg` });
    expect(store.isFull()).toBe(true);
    expect(store.toggle({ src: '/photos/una-mas.jpg' })).toBe(false);
    expect(store.count()).toBe(LIMITS.items);
  });

  it('una foto que no es de la web no se guarda', () => {
    store.toggle({ src: 'https://evil.com/x.jpg' });
    expect(store.count()).toBe(0);
  });

  it('remove quita una foto y deja las demás', () => {
    store.toggle(A);
    store.toggle(B);
    store.remove(A.src);
    expect(store.getSelection().items).toEqual([B]);
  });

  it('clear lo vacía todo y borra la clave de localStorage', () => {
    store.toggle(A);
    store.setDetails({ name: 'Ana', message: 'Hola' });
    store.clear();
    expect(store.getSelection()).toEqual({ items: [] });
    expect(localStorage.getItem(KEY)).toBeNull();
  });
});

describe('comentarios, nombre y mensaje', () => {
  it('setNote pone el comentario de una foto guardada', () => {
    store.toggle(A);
    store.setNote(A, 'La luz');
    expect(store.getSelection().items[0].note).toBe('La luz');
  });

  it('escribir un comentario en una foto sin guardar la guarda (escribir es querer guardarla)', () => {
    store.setNote(B, 'Me encanta');
    expect(store.getSelection().items).toEqual([{ ...B, note: 'Me encanta' }]);
  });

  it('un comentario vacío en una foto sin guardar no la guarda', () => {
    store.setNote(B, '   ');
    expect(store.count()).toBe(0);
  });

  it('con la preselección llena, un comentario no añade otra foto', () => {
    for (let i = 0; i < LIMITS.items; i++) store.toggle({ src: `/photos/${i}.jpg` });
    store.setNote(B, 'una más');
    expect(store.isSelected(B.src)).toBe(false);
  });

  it('setDetails guarda nombre y mensaje (aunque aún no haya fotos)', () => {
    store.setDetails({ name: 'Ana y Pablo', message: 'Boda en Ronda' });
    expect(saved()).toEqual({ name: 'Ana y Pablo', message: 'Boda en Ronda', items: [] });
    store.toggle(A);
    expect(store.getSelection()).toEqual({ name: 'Ana y Pablo', message: 'Boda en Ronda', items: [A] });
  });
});

describe('avisos de cambio', () => {
  it('cada cambio llega a subscribe con la preselección nueva; tras darse de baja, no', () => {
    const listener = vi.fn();
    const stop = store.subscribe(listener);
    store.toggle(A);
    expect(listener).toHaveBeenLastCalledWith({ items: [A] });
    stop();
    store.toggle(B);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('el evento CHANGE se dispara en document', () => {
    const onChange = vi.fn();
    document.addEventListener(store.CHANGE, onChange);
    store.toggle(A);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('un cambio hecho en otra pestaña (evento storage) también llega', () => {
    const listener = vi.fn();
    store.subscribe(listener);
    localStorage.setItem(KEY, JSON.stringify({ items: [B] }));
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    expect(listener).toHaveBeenCalledWith({ items: [B] });
    window.dispatchEvent(new StorageEvent('storage', { key: 'otra-clave' }));
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('datos guardados raros', () => {
  it('un JSON roto en localStorage cuenta como preselección vacía, y se puede seguir guardando', () => {
    localStorage.setItem(KEY, '{roto');
    expect(store.getSelection()).toEqual({ items: [] });
    store.toggle(A);
    expect(saved()).toEqual({ items: [A] });
  });

  it('lo guardado se limpia al leerlo (fotos ajenas fuera)', () => {
    localStorage.setItem(KEY, JSON.stringify({ items: [{ src: 'https://evil.com/x.jpg' }, A] }));
    expect(store.getSelection().items).toEqual([A]);
  });
});

describe('sin localStorage (navegación privada estricta)', () => {
  beforeEach(async () => {
    vi.spyOn(localStorage, 'setItem').mockImplementation(() => { throw new Error('SecurityError'); });
    store = await loadStore();
  });

  it('la preselección vive en memoria y funciona igual', () => {
    expect(store.toggle(A)).toBe(true);
    expect(localStorage.length).toBe(0); // de verdad no se ha escrito nada
    store.setNote(A, 'nota');
    expect(store.getSelection().items).toEqual([{ ...A, note: 'nota' }]);
    expect(store.toggle(A)).toBe(false);
    expect(store.count()).toBe(0);
  });
});
