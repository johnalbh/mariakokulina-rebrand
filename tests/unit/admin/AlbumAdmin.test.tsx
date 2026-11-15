// @vitest-environment happy-dom
// Panel /admin completo contra un servidor falso: entrar, lista, abrir por URL, crear, borrar, guardar y salir.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AlbumAdmin from '../../../src/components/admin/AlbumAdmin';
import { album } from '../albums/fixtures';
import { PASSWORD, adminServer, signIn } from './server';

const albums = [album({ id: 'a', title: 'Boda A', sort: 0 }), album({ id: 'b', title: 'Boda B', slug: 'boda-b', sort: 1, published: false })];

afterEach(() => history.replaceState(null, '', '/admin'));

describe('AlbumAdmin', () => {
  it('muestra «Cargando…» y luego la entrada; con la contraseña aparece la lista', async () => {
    adminServer({ albums });
    render(<AlbumAdmin />);
    expect(screen.getByText('Cargando…')).toBeTruthy();
    await userEvent.type(await screen.findByLabelText('Contraseña'), `${PASSWORD}{Enter}`);
    expect(await screen.findByText('Tus álbumes')).toBeTruthy();
    expect(await screen.findByText('2 álbumes · 1 en la web')).toBeTruthy(); // la lista llega después del estado
  });

  it('avisos del almacén: modo local y solo lectura', async () => {
    signIn();
    adminServer({ albums, status: { backend: 'local', canWrite: false } });
    render(<AlbumAdmin />);
    expect(await screen.findByText('Modo pruebas (local)')).toBeTruthy();
    expect(screen.getByText('Solo lectura: falta configurar Supabase')).toBeTruthy();
  });

  it('?album=<id> abre ese álbum al cargar; volver lo quita de la URL', async () => {
    signIn();
    adminServer({ albums });
    history.replaceState(null, '', '/admin?album=b');
    render(<AlbumAdmin />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Boda B' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: '← Todos los álbumes' }));
    expect(await screen.findByText('Tus álbumes')).toBeTruthy();
    expect(location.search).toBe('');
  });

  it('un ?album= que no existe deja la lista', async () => {
    signIn();
    adminServer({ albums });
    history.replaceState(null, '', '/admin?album=nada');
    render(<AlbumAdmin />);
    expect(await screen.findByText('Tus álbumes')).toBeTruthy();
  });

  it('abrir un álbum pone su id en la URL', async () => {
    signIn();
    adminServer({ albums });
    render(<AlbumAdmin />);
    await userEvent.click((await screen.findAllByRole('button', { name: 'Editar' }))[0]);
    expect(location.search).toBe('?album=a');
    expect(screen.getByRole('heading', { level: 1, name: 'Boda A' })).toBeTruthy();
  });

  it('crear un álbum lo guarda oculto, al final, y abre el editor', async () => {
    signIn();
    const server = adminServer({ albums });
    render(<AlbumAdmin />);
    await screen.findByText('2 álbumes · 1 en la web'); // esperar la lista: el nuevo va detrás de los que hay
    await userEvent.click(screen.getByRole('button', { name: '＋ Nuevo álbum' }));
    await userEvent.type(screen.getByPlaceholderText('Ej.: Boda de Ana y Luis'), 'Familia Nerja');
    await userEvent.click(screen.getByRole('button', { name: 'Crear y añadir fotos →' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Familia Nerja' })).toBeTruthy();
    expect(server.posts[0]).toMatchObject({ title: 'Familia Nerja', category: 'wedding', published: false, sort: 2, photos: [], slug: '' });
    expect(location.search).toBe(`?album=${server.posts[0].id}`);
  });

  it('borrar un álbum lo quita de la lista y avisa', async () => {
    signIn();
    const server = adminServer({ albums });
    render(<AlbumAdmin />);
    const row = await screen.findByRole('button', { name: /Boda B\. Arrastra/ });
    await userEvent.click(within(row).getByRole('button', { name: 'Eliminar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sí, borrar' }));
    expect(await screen.findByText('Álbum eliminado.')).toBeTruthy();
    expect(server.deletes).toEqual(['b']);
    expect(screen.queryByText('Boda B')).toBeNull();
  });

  it('guardar en el editor actualiza la lista; un error se muestra en el aviso', async () => {
    signIn();
    let fail = false;
    adminServer({ albums, onPostAlbum: () => (fail ? { status: 500, body: { error: 'Supabase caído' } } : undefined) });
    history.replaceState(null, '', '/admin?album=a');
    render(<AlbumAdmin />);
    const name = await screen.findByLabelText(/^Nombre del álbum/);
    await userEvent.type(name, ' y Luis');
    await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cambios' })[0]);
    expect(await screen.findByText('Guardado. Ya está en la web.')).toBeTruthy();
    fail = true;
    await userEvent.type(name, '!');
    await userEvent.click(screen.getAllByRole('button', { name: 'Guardar cambios' })[0]);
    expect(await screen.findByText('No se pudo guardar: Supabase caído')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    await userEvent.click(screen.getByRole('button', { name: '← Todos los álbumes' }));
    expect(await screen.findByRole('button', { name: 'Boda A y Luis' })).toBeTruthy();
  });

  it('salir borra la sesión y vuelve a pedir la contraseña', async () => {
    signIn();
    adminServer({ albums });
    render(<AlbumAdmin />);
    await userEvent.click(await screen.findByRole('button', { name: 'Salir' }));
    expect(await screen.findByLabelText('Contraseña')).toBeTruthy();
    expect(sessionStorage.getItem('mk-admin-token')).toBeNull();
  });

  it('si no se puede cargar la lista, lo avisa', async () => {
    signIn();
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url === '/api/admin/login'
      ? new Response(JSON.stringify({ configured: true, backend: 'supabase', canWrite: true, authed: true }))
      : new Response(JSON.stringify({ error: 'timeout' }), { status: 500 }))));
    render(<AlbumAdmin />);
    expect(await screen.findByText('timeout')).toBeTruthy();
    await waitFor(() => expect(screen.queryByText('Todavía no hay álbumes.')).toBeNull());
  });
});
