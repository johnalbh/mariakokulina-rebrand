// @vitest-environment happy-dom
// Rejilla de fotos del editor (PhotoGrid) sobre la lista ordenable (Sortable, dnd-kit).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PhotoGrid, { type PendingPhoto } from '../../../src/components/admin/albums/PhotoGrid';
import Sortable from '../../../src/components/admin/albums/Sortable';
import { photo } from '../albums/fixtures';

const photos = [photo('p1'), photo('p2'), photo('p3')];
const handlers = () => ({ onMove: vi.fn(), onCover: vi.fn(), onFirst: vi.fn(), onRemove: vi.fn() });

describe('PhotoGrid', () => {
  it('una miniatura numerada por foto, en orden', () => {
    render(<PhotoGrid photos={photos} coverId="p2" pending={[]} {...handlers()} />);
    const items = screen.getAllByRole('button', { name: /Arrastra para moverla/ });
    expect(items.map((li) => li.getAttribute('aria-label'))).toEqual([
      'Foto 1. Arrastra para moverla.', 'Foto 2, portada. Arrastra para moverla.', 'Foto 3. Arrastra para moverla.',
    ]);
    expect(items[0].querySelector('img')?.getAttribute('src')).toBe('/photos/albums/boda/p1-thumb.jpg');
    expect(items[1].className).toContain('is-cover');
    expect(within(items[1]).getByText('★ Portada')).toBeTruthy();
  });

  it('sin portada elegida marca la primera', () => {
    render(<PhotoGrid photos={photos} coverId={null} pending={[]} {...handlers()} />);
    expect(screen.getAllByText('★ Portada')).toHaveLength(1);
    expect(screen.getByRole('button', { name: 'Foto 1, portada. Arrastra para moverla.' })).toBeTruthy();
  });

  it('★ portada, ⇤ primera (desactivado en la primera) y × quitar', async () => {
    const h = handlers();
    render(<PhotoGrid photos={photos} coverId="p1" pending={[]} {...h} />);
    await userEvent.click(screen.getByLabelText('Usar la foto 3 como portada'));
    expect(h.onCover).toHaveBeenCalledWith('p3');
    expect((screen.getByLabelText('Poner la foto 1 la primera') as HTMLButtonElement).disabled).toBe(true);
    await userEvent.click(screen.getByLabelText('Poner la foto 2 la primera'));
    expect(h.onFirst).toHaveBeenCalledWith('p2');
    await userEvent.click(screen.getByLabelText('Quitar la foto 3'));
    expect(h.onRemove).toHaveBeenCalledWith('p3');
    expect(h.onMove).not.toHaveBeenCalled(); // pulsar un botón no arrastra
  });

  it('las fotos subiéndose van al final con su estado', () => {
    const pending: PendingPhoto[] = [
      { key: 'k1', name: 'a.jpg', preview: 'blob:a', state: 'uploading' },
      { key: 'k2', name: 'b.heic', preview: '', state: 'error' },
      { key: 'k3', name: 'c.jpg', preview: 'blob:c', state: 'waiting' },
    ];
    const { container } = render(<PhotoGrid photos={photos} coverId={null} pending={pending} {...handlers()} />);
    const last = [...container.querySelectorAll('ul > li')].slice(-3);
    expect(last.map((li) => li.getAttribute('aria-label'))).toEqual(['a.jpg: Subiendo…', 'b.heic: Error', 'c.jpg: En cola']);
    expect(last[0].querySelector('.adm-spinner')).toBeTruthy();
    expect(last[1].querySelector('img')).toBeNull();
    expect(last[1].textContent).toContain('b.heic');
    expect(last[2].className).toBe('adm-photo adm-photo--pending is-waiting');
  });
});

describe('Sortable (teclado)', () => {
  // happy-dom no maqueta: cada <li> ocupa una fila de 100 px para que dnd-kit sepa qué hay debajo.
  let restore: () => void;
  beforeEach(() => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
      const i = this.tagName === 'LI' && this.parentElement ? [...this.parentElement.children].indexOf(this) : 0;
      return { x: 0, y: i * 100, top: i * 100, left: 0, width: 300, height: 90, right: 300, bottom: i * 100 + 90, toJSON() {} } as DOMRect;
    };
    restore = () => { HTMLElement.prototype.getBoundingClientRect = original; };
  });
  afterEach(() => restore());

  const List = ({ onMove, disabled = false }: { onMove(from: number, to: number): void; disabled?: boolean }) => (
    <Sortable
      items={['A', 'B', 'C']}
      getId={(x) => x}
      onMove={onMove}
      layout="list"
      className="lista"
      disabled={disabled}
      describe={(x) => `el álbum ${x}`}
      renderItem={(x, i, drag) => <li ref={drag.ref} style={drag.style} {...drag.attributes} {...drag.listeners} aria-label={`fila ${x}`} data-i={i}>{x}</li>}
      renderOverlay={(x) => <div>flotando {x}</div>}
    />
  );
  // dnd-kit mide en el siguiente fotograma: tras cada tecla se deja pasar un instante.
  const key = async (el: Element, code: string) => {
    await act(async () => { fireEvent.keyDown(el, { code, key: code === 'Space' ? ' ' : code }); });
    await act(async () => { await new Promise((r) => setTimeout(r, 20)); });
  };

  it('espacio coge, flecha abajo mueve y espacio suelta → onMove(desde, hasta)', async () => {
    const onMove = vi.fn();
    const { container } = render(<List onMove={onMove} />);
    const a = screen.getByLabelText('fila A');
    a.focus();
    await key(a, 'Space');
    expect(container.querySelector('ul')?.className).toBe('lista is-sorting');
    expect(screen.getByText('flotando A')).toBeTruthy(); // la copia que flota (DragOverlay)
    await key(a, 'ArrowDown');
    expect(document.body.textContent).toContain('Posición 2 de 3.');
    await key(a, 'Space');
    expect(onMove).toHaveBeenCalledWith(0, 1);
    expect(document.body.textContent).toContain('el álbum A colocado en la posición 2.');
    expect(container.querySelector('ul')?.className).toBe('lista');
  });

  it('Escape cancela sin mover', async () => {
    const onMove = vi.fn();
    render(<List onMove={onMove} />);
    const b = screen.getByLabelText('fila B');
    b.focus();
    await key(b, 'Space');
    await key(b, 'ArrowDown');
    await key(b, 'Escape');
    expect(onMove).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Cancelado: el álbum B vuelve a su sitio.');
  });

  it('desactivada (solo lectura) no se puede coger', async () => {
    const onMove = vi.fn();
    const { container } = render(<List onMove={onMove} disabled />);
    const a = screen.getByLabelText('fila A');
    await key(a, 'Space');
    expect(container.querySelector('ul')?.className).toBe('lista');
  });

  it('instrucciones en español para lectores de pantalla', () => {
    render(<List onMove={vi.fn()} />);
    expect(screen.getByText(/Para mover: pulsa espacio, usa las flechas/)).toBeTruthy();
  });
});
