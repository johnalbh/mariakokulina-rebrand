// @vitest-environment happy-dom
// Lista de álbumes del panel: recuentos, estados, crear, abrir y borrar.
import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AlbumList from '../../../src/components/admin/albums/AlbumList';
import type { Album } from '../../../src/lib/albums/types';
import { album, photo } from '../albums/fixtures';

const albums = [
  album({ id: 'a', title: 'Boda de Ana', coverId: 'p2' }),
  album({ id: 'b', title: 'Pareja', category: 'couple', location: '', photos: [photo('q1')] }),
  album({ id: 'c', title: 'Sin fotos', published: true, photos: [] }),
  album({ id: 'd', title: 'Borrador', published: false }),
];

const setup = (over: { albums?: Album[]; loaded?: boolean; canWrite?: boolean; busy?: boolean } = {}) => {
  const props = {
    loaded: true, albums, canWrite: true, busy: false, ...over,
    onOpen: vi.fn(), onMove: vi.fn(), onCreate: vi.fn(async () => {}), onDelete: vi.fn(async () => {}),
  };
  render(<AlbumList {...props} />);
  return props;
};
const row = (title: string) => screen.getByRole('button', { name: new RegExp(`: ${title}\\. Arrastra`) });

describe('AlbumList', () => {
  it('cuenta los álbumes y cuántos se ven en la web', () => {
    setup();
    expect(screen.getByText('4 álbumes · 2 en la web')).toBeTruthy();
  });

  it('cada fila: posición, portada, categoría, lugar, nº de fotos y estado', () => {
    setup();
    const a = row('Boda de Ana');
    expect(a.getAttribute('aria-label')).toBe('Álbum 1: Boda de Ana. Arrastra para moverlo.');
    expect(a.querySelector('img')?.getAttribute('src')).toBe('/photos/albums/boda/p2-thumb.jpg');
    expect(within(a).getByText('Bodas · Marbella · 3 fotos')).toBeTruthy();
    expect(within(a).getByText('● En la web')).toBeTruthy();
    expect(within(a).getByText('Ver en la web').getAttribute('href')).toBe('/es/portafolio/boda-en-marbella');
    expect(within(row('Pareja')).getByText('Parejas · sin lugar · 1 foto')).toBeTruthy();
    expect(within(row('Sin fotos')).getByText('○ Sin fotos todavía')).toBeTruthy();
    expect(within(row('Sin fotos')).getByText('Sin fotos', { selector: '.adm-muted' })).toBeTruthy();
    expect(within(row('Borrador')).getByText('○ Borrador (oculto)')).toBeTruthy();
    expect(within(row('Borrador')).queryByText('Ver en la web')).toBeNull();
  });

  it('abrir un álbum desde el título o desde «Editar»', async () => {
    const p = setup();
    await userEvent.click(within(row('Pareja')).getByRole('button', { name: 'Pareja' }));
    await userEvent.click(within(row('Borrador')).getByRole('button', { name: 'Editar' }));
    expect(p.onOpen.mock.calls.map(([a]) => (a as Album).id)).toEqual(['b', 'd']);
    expect(p.onMove).not.toHaveBeenCalled();
  });

  it('crear: nombre (sin espacios sobrantes) y categoría; el formulario se cierra', async () => {
    const p = setup();
    await userEvent.click(screen.getByRole('button', { name: '＋ Nuevo álbum' }));
    const submit = screen.getByRole('button', { name: 'Crear y añadir fotos →' }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    await userEvent.type(screen.getByPlaceholderText('Ej.: Boda de Ana y Luis'), '  Familia en Nerja  ');
    await userEvent.selectOptions(screen.getByRole('combobox'), 'family');
    await userEvent.click(submit);
    expect(p.onCreate).toHaveBeenCalledWith('Familia en Nerja', 'family');
    expect(screen.queryByText('Nuevo álbum', { selector: 'h2' })).toBeNull();
  });

  it('cancelar la creación', async () => {
    const p = setup();
    await userEvent.click(screen.getByRole('button', { name: '＋ Nuevo álbum' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('button', { name: 'Crear y añadir fotos →' })).toBeNull();
    expect(p.onCreate).not.toHaveBeenCalled();
  });

  it('borrar pide confirmación con el nº de fotos', async () => {
    const p = setup();
    await userEvent.click(within(row('Boda de Ana')).getByRole('button', { name: 'Eliminar' }));
    expect(screen.getByRole('alert').textContent).toContain('¿Borrar «Boda de Ana» y sus 3 fotos? No se puede deshacer.');
    await userEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('alert')).toBeNull();
    await userEvent.click(within(row('Boda de Ana')).getByRole('button', { name: 'Eliminar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Sí, borrar' }));
    expect(p.onDelete).toHaveBeenCalledWith('a');
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('en solo lectura no se puede crear ni borrar', () => {
    setup({ canWrite: false });
    expect((screen.getByRole('button', { name: '＋ Nuevo álbum' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByRole('button', { name: 'Eliminar' }).every((b) => (b as HTMLButtonElement).disabled)).toBe(true);
  });

  it('ocupado (guardando el orden…) no deja crear', () => {
    setup({ busy: true });
    expect((screen.getByRole('button', { name: '＋ Nuevo álbum' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('sin álbumes invita a crear el primero (solo cuando ya cargó la lista)', async () => {
    const p = setup({ albums: [], loaded: false });
    expect(screen.queryByText('Todavía no hay álbumes.')).toBeNull();
    expect(screen.queryByText(/Este es el orden del portafolio/)).toBeNull();
    render(<AlbumList {...p} loaded />);
    await userEvent.click(screen.getByRole('button', { name: '＋ Crear mi primer álbum' }));
    expect(screen.getByRole('button', { name: 'Crear y añadir fotos →' })).toBeTruthy();
  });
});
