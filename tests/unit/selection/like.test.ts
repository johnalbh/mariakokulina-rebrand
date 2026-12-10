// @vitest-environment happy-dom
// ♡ compartido por la rejilla del álbum y el visor (src/scripts/selection/like.ts).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIMITS } from '../../../src/lib/selection/codec';
import { albumItem, photoItem, saveLike, setStateText, toggleLike } from '../../../src/scripts/selection/like';
import { clear, count, isAlbumSaved, isSelected } from '../../../src/scripts/selection/store';

afterEach(() => {
  delete (window as { va?: unknown }).va;
  clear();
});

const ALBUM = { title: 'Boda de Ana', photos: [{ src: '/photos/a1.jpg', thumb: '/photos/a1-t.jpg' }, { src: '/photos/a2.jpg', thumb: '/photos/a2-t.jpg' }, { src: '/photos/a3.jpg' }] };

describe('albumItem («Me gusta el álbum»)', () => {
  it('el álbum entero: su portada, su título, su dirección y cuántas fotos tiene', () => {
    expect(albumItem(ALBUM, 'boda-ana', 1)).toEqual({ src: '/photos/a2.jpg', thumb: '/photos/a2-t.jpg', title: 'Boda de Ana', album: 'boda-ana', count: 3 });
  });

  it('sin portada válida, la primera foto; sin fotos o sin dirección, nada', () => {
    expect(albumItem(ALBUM, 'boda-ana', 9)?.src).toBe('/photos/a1.jpg');
    expect(albumItem(ALBUM, 'boda-ana')?.src).toBe('/photos/a1.jpg');
    expect(albumItem({ title: 'x', photos: [] }, 'x')).toBeNull();
    expect(albumItem(ALBUM, '')).toBeNull();
  });

  it('toggleLike lo guarda y lo quita como uno solo, y la analítica sabe que es un álbum', () => {
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    expect(toggleLike(albumItem(ALBUM, 'boda-ana')!)).toBe(true);
    expect(isAlbumSaved('boda-ana')).toBe(true);
    expect(count()).toBe(1);
    expect(va).toHaveBeenCalledWith('event', { name: 'selection_add', data: { from: 'Boda de Ana', album: 'boda-ana' } });
    expect(toggleLike(albumItem(ALBUM, 'boda-ana')!)).toBe(false);
    expect(count()).toBe(0);
  });
});

describe('saveLike (dos toques, como en Instagram)', () => {
  it('guarda la foto y, si ya estaba, ahí se queda (nunca la quita); cuenta en la analítica una sola vez', () => {
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    const item = { src: '/photos/d.jpg', title: 'Boda' };
    expect(saveLike(item)).toBe(true);
    expect(saveLike(item)).toBe(true);
    expect(isSelected(item.src)).toBe(true);
    expect(count()).toBe(1);
    expect(va).toHaveBeenCalledTimes(1);
  });

  it('con la preselección llena no guarda (false)', () => {
    for (let i = 0; i < LIMITS.items; i++) toggleLike({ src: `/photos/full-${i}.jpg` });
    expect(saveLike({ src: '/photos/otra.jpg' })).toBe(false);
    expect(isSelected('/photos/otra.jpg')).toBe(false);
  });
});

describe('photoItem', () => {
  it('foto de álbum → elemento de la preselección con el título del álbum', () => {
    expect(photoItem({ src: '/photos/a.jpg', thumb: '/photos/a-t.jpg' }, 'Boda')).toEqual({ src: '/photos/a.jpg', thumb: '/photos/a-t.jpg', title: 'Boda' });
  });

  it('sin miniatura (o vacía) no guarda el campo', () => {
    expect(photoItem({ src: '/photos/a.jpg', thumb: '' }, 'Boda')).toEqual({ src: '/photos/a.jpg', thumb: undefined, title: 'Boda' });
    expect('thumb' in JSON.parse(JSON.stringify(photoItem({ src: '/photos/a.jpg' }, 'Boda')))).toBe(false);
  });
});

describe('toggleLike', () => {
  it('guarda (true) y quita (false); solo cuenta en la analítica lo guardado', () => {
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    const item = { src: '/photos/a.jpg', title: 'Boda en Ronda' };
    expect(toggleLike(item)).toBe(true);
    expect(isSelected(item.src)).toBe(true);
    expect(toggleLike(item)).toBe(false);
    expect(count()).toBe(0);
    expect(va).toHaveBeenCalledTimes(1);
    expect(va).toHaveBeenCalledWith('event', { name: 'selection_add', data: { from: 'Boda en Ronda' } });
  });

  it('sin título cuenta con «from» vacío; sin Vercel Analytics no falla', () => {
    expect(() => toggleLike({ src: '/photos/b.jpg' })).not.toThrow();
    const va = vi.fn();
    (window as { va?: unknown }).va = va;
    toggleLike({ src: '/photos/c.jpg' });
    expect(va).toHaveBeenCalledWith('event', { name: 'selection_add', data: { from: '' } });
  });
});

describe('setStateText', () => {
  it('pone data-on o data-off según el estado', () => {
    const label = document.createElement('span');
    label.dataset.on = 'Guardada';
    label.dataset.off = 'Me gusta';
    setStateText(label, true);
    expect(label.textContent).toBe('Guardada');
    setStateText(label, false);
    expect(label.textContent).toBe('Me gusta');
  });

  it('sin el texto del estado la deja vacía (no «undefined»)', () => {
    const label = document.createElement('span');
    setStateText(label, true);
    expect(label.textContent).toBe('');
  });
});
