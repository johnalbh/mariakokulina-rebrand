// @vitest-environment happy-dom
// Reordenar álbumes en /admin. La lista se sustituye por una que llama a onMove directamente
// (el arrastre con dnd-kit ya se prueba en PhotoGrid.test.tsx).
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AlbumAdmin from '../../../src/components/admin/AlbumAdmin';
import { album } from '../albums/fixtures';
import { adminServer, signIn } from './server';

vi.mock('../../../src/components/admin/albums/AlbumList', () => ({
  default: (p: { albums: { id: string; title: string }[]; onMove(from: number, to: number): void }) => (
    <div>
      <ol aria-label="orden">{p.albums.map((a) => <li key={a.id}>{a.title}</li>)}</ol>
      <button onClick={() => p.onMove(0, 2)}>mover A al final</button>
    </div>
  ),
}));

const three = () => [album({ id: 'a', title: 'A', sort: 0 }), album({ id: 'b', title: 'B', sort: 1 }), album({ id: 'c', title: 'C', sort: 2 })];
const shown = () => screen.getAllByRole('listitem').map((li) => li.textContent);
/** Espera a que llegue la lista (el botón aparece antes, en cuanto la sesión es válida) y mueve A al final. */
const moveFirstToEnd = async () => {
  await screen.findByText('C');
  fireEvent.click(screen.getByText('mover A al final'));
};

describe('reordenar álbumes', () => {
  it('se ve al instante y guarda solo los álbumes que cambian de posición', async () => {
    signIn();
    const server = adminServer({ albums: three() });
    render(<AlbumAdmin />);
    await moveFirstToEnd();
    expect(shown()).toEqual(['B', 'C', 'A']);
    expect(await screen.findByText('Orden guardado. Así se ve ya el portafolio.')).toBeTruthy();
    expect(server.posts.map((a) => [a.id, a.sort])).toEqual([['b', 0], ['c', 1], ['a', 2]]);
  });

  it('si falla a medias, enseña el orden real del servidor (el que ya ve la web)', async () => {
    signIn();
    const server = adminServer({ albums: three(), onPostAlbum: (_a, n) => (n === 2 ? { status: 500, body: { error: 'caído' } } : undefined) });
    render(<AlbumAdmin />);
    await moveFirstToEnd();
    expect(await screen.findByText('No se pudo guardar el orden: caído')).toBeTruthy();
    // B quedó guardado con sort 0 (y más reciente): el servidor tiene B, A, C — no el A, B, C de antes.
    await waitFor(() => expect(shown()).toEqual(server.sorted().map((a) => a.title)));
    expect(shown()).toEqual(['B', 'A', 'C']);
  });

  it('si además no se puede recargar, vuelve al orden de antes', async () => {
    signIn();
    let failGet = false;
    const server = adminServer({ albums: three(), onPostAlbum: () => { failGet = true; return { status: 500, body: { error: 'caído' } }; } });
    const real = server.fetch.getMockImplementation()!;
    server.fetch.mockImplementation(async (url: string, init?: RequestInit) =>
      failGet && url === '/api/admin/albums' && !init?.method ? new Response('{}', { status: 503 }) : real(url, init));
    render(<AlbumAdmin />);
    await moveFirstToEnd();
    expect(await screen.findByText('No se pudo guardar el orden: caído')).toBeTruthy();
    await waitFor(() => expect(shown()).toEqual(['A', 'B', 'C']));
  });
});
