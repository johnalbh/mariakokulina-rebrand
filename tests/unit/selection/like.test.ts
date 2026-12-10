// @vitest-environment happy-dom
// ♡ compartido por la rejilla del álbum y el visor (src/scripts/selection/like.ts).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { photoItem, setStateText, toggleLike } from '../../../src/scripts/selection/like';
import { count, isSelected } from '../../../src/scripts/selection/store';

afterEach(() => { delete (window as { va?: unknown }).va; });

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
