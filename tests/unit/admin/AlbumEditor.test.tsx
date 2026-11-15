// @vitest-environment happy-dom
// Editor de un álbum: textos por idioma, publicar, fotos (quitar/deshacer, portada, orden), subida y guardado.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import AlbumEditor from '../../../src/components/admin/albums/AlbumEditor';
import type { AdminApi, FlashFn } from '../../../src/components/admin/useAdminSession';
import type { Album, AlbumPhoto } from '../../../src/lib/albums/types';
import { album } from '../albums/fixtures';

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview');
  URL.revokeObjectURL = vi.fn();
});

const uploaded = (id: string): AlbumPhoto => ({ id, src: `/u/${id}.jpg`, thumb: `/u/${id}-thumb.jpg`, mid: `/u/${id}-mid.jpg`, w: 1600, h: 1067 });

function setup(over: { album?: Album; canWrite?: boolean; save?: (a: Album) => Promise<Album | null>; upload?: (n: number) => Promise<unknown> } = {}) {
  let n = 0;
  const api = vi.fn(async (path: string, _init?: RequestInit) => {
    if (path !== '/api/admin/upload') throw new Error(`ruta inesperada ${path}`);
    n++;
    return over.upload ? over.upload(n) : { photo: uploaded(`n${n}`) };
  });
  const flash = vi.fn() as unknown as FlashFn & ReturnType<typeof vi.fn>;
  // Como AlbumAdmin.save: devuelve lo guardado (con dirección si no la tenía).
  const save = vi.fn(over.save ?? (async (a: Album) => ({ ...a, slug: a.slug || 'auto' })));
  const onBack = vi.fn();
  const utils = render(
    <AlbumEditor album={over.album ?? album({ published: false })} canWrite={over.canWrite ?? true} api={api as unknown as AdminApi} flash={flash} save={save} onBack={onBack} />,
  );
  return { ...utils, api, flash: flash as unknown as ReturnType<typeof vi.fn>, save, onBack };
}

const saveButton = () => screen.getAllByRole('button', { name: /Guardar cambios|✓ Guardado|Guardando…/ })[0] as HTMLButtonElement;
const fileInput = (c: HTMLElement) => c.querySelector('input[type=file]') as HTMLInputElement;
const jpg = (name: string) => new File(['x'], name, { type: 'image/jpeg' });
const selectFiles = (c: HTMLElement, files: File[]) => fireEvent.change(fileInput(c), { target: { files } });
const langTab = (name: RegExp) => within(document.querySelector('.adm-langtabs') as HTMLElement).getByRole('tab', { name });
const photoCount = () => screen.getByRole('heading', { name: /Fotos · \d+/ }).textContent;

describe('cabecera y guardado', () => {
  it('un álbum oculto: título, estado y «✓ Guardado» desactivado sin cambios', () => {
    setup();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Boda en Marbella');
    expect(screen.getByText('○ Oculto (borrador)', { selector: '.adm-pill' })).toBeTruthy();
    expect(saveButton().textContent).toBe('✓ Guardado');
    expect(saveButton().disabled).toBe(true);
    expect(screen.queryByText('Ver en la web ↗')).toBeNull();
  });

  it('un álbum publicado con fotos enlaza a la web', () => {
    setup({ album: album() });
    expect(screen.getByText('● En la web', { selector: '.adm-pill' })).toBeTruthy();
    expect(screen.getByText('Ver en la web ↗').getAttribute('href')).toBe('/es/portafolio/boda-en-marbella');
  });

  it('editar el nombre activa «Guardar cambios» y la barra; guardar envía el álbum y avisa', async () => {
    const { save, flash, container } = setup();
    const name = screen.getByLabelText(/^Nombre del álbum/);
    await userEvent.clear(name);
    await userEvent.type(name, 'Boda de Ana');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Boda de Ana');
    expect(container.querySelector('.adm-savebar')?.className).toBe('adm-savebar is-on');
    await userEvent.click(saveButton());
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ title: 'Boda de Ana' }));
    expect(flash).toHaveBeenLastCalledWith('ok', 'Guardado.');
    await waitFor(() => expect(saveButton().textContent).toBe('✓ Guardado'));
    expect(container.querySelector('.adm-savebar')?.className).toBe('adm-savebar');
  });

  it('al publicar avisa de que ya está en la web', async () => {
    const { flash } = setup();
    await userEvent.click(screen.getByRole('switch'));
    await userEvent.click(saveButton());
    expect(flash).toHaveBeenLastCalledWith('ok', 'Guardado. Ya está en la web.');
    expect(screen.getByText('● En la web', { selector: '.adm-pill' })).toBeTruthy();
  });

  it('si guardar falla, los cambios siguen pendientes', async () => {
    const { flash } = setup({ save: async () => null });
    await userEvent.type(screen.getByLabelText(/^Lugar/), ' centro');
    await userEvent.click(saveButton());
    expect(flash).not.toHaveBeenCalled(); // el error lo avisa save() (AlbumAdmin)
    expect(saveButton().textContent).toBe('Guardar cambios');
  });

  it('«Descartar» vuelve a lo guardado', async () => {
    setup();
    await userEvent.type(screen.getByLabelText(/^Lugar/), 'XXX');
    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect((screen.getByLabelText(/^Lugar/) as HTMLInputElement).value).toBe('Marbella');
  });

  it('en solo lectura no se puede guardar ni publicar', async () => {
    setup({ canWrite: false });
    await userEvent.type(screen.getByLabelText(/^Lugar/), 'x');
    expect(saveButton().disabled).toBe(true);
    expect((screen.getByRole('switch') as HTMLInputElement).disabled).toBe(true);
    expect(fileInput(document.body).disabled).toBe(true);
  });
});

describe('textos por idioma y opciones', () => {
  it('la traducción se guarda aparte y lo vacío muestra el español como pista', async () => {
    const { save } = setup();
    await userEvent.click(langTab(/^English/));
    expect(screen.getByText(/Traducción opcional/)).toBeTruthy();
    expect(screen.queryByRole('combobox', { name: /Categoría/ })).toBeNull(); // la categoría es común
    const name = screen.getByLabelText(/^Nombre del álbum/) as HTMLInputElement;
    expect(name.value).toBe('');
    expect(name.placeholder).toBe('En español: Boda en Marbella');
    expect((screen.getByLabelText(/^Lugar/) as HTMLInputElement).placeholder).toBe('En español: Marbella');
    await userEvent.type(name, 'Wedding');
    await userEvent.click(saveButton());
    const sent = save.mock.calls[0][0];
    expect(sent.title).toBe('Boda en Marbella');
    expect(sent.i18n?.en?.title).toBe('Wedding');
    await userEvent.click(langTab(/^Español/));
    expect((screen.getByLabelText(/^Nombre del álbum/) as HTMLInputElement).value).toBe('Boda en Marbella');
  });

  it('dirección web: vaciarla la deja vacía (se crea del nombre), no «album»', async () => {
    setup();
    const slug = screen.getByLabelText(/^Dirección web/) as HTMLInputElement;
    await userEvent.clear(slug);
    expect(slug.value).toBe('');
    expect(slug.placeholder).toBe('boda-en-marbella');
  });

  it('categoría y dirección web (se puede escribir con guiones y se limpia)', async () => {
    const { save } = setup();
    await userEvent.selectOptions(screen.getByLabelText(/^Categoría/), 'portrait');
    const slug = screen.getByLabelText(/^Dirección web/);
    await userEvent.clear(slug);
    await userEvent.type(slug, 'Mi Álbum-de boda');
    expect((slug as HTMLInputElement).value).toBe('mi-album-de-boda');
    expect(screen.getByText('mi-album-de-boda', { selector: 'b' })).toBeTruthy();
    await userEvent.click(saveButton());
    expect(save.mock.calls[0][0]).toMatchObject({ category: 'portrait', slug: 'mi-album-de-boda' });
  });

  it('pasos para publicar: se marcan solos', async () => {
    const { container } = setup({ album: album({ title: 'Nuevo álbum', location: '', photos: [], published: false }) });
    expect(within(container.querySelector('.adm-steps') as HTMLElement).getByText('0 de 5')).toBeTruthy();
    expect(screen.getByText('Para publicar este álbum')).toBeTruthy();
    await userEvent.type(screen.getByLabelText(/^Lugar/), 'Ronda');
    expect(within(container.querySelector('.adm-steps') as HTMLElement).getByText('1 de 5')).toBeTruthy();
  });

  it('álbum publicado y completo: «¡Perfecto!»', () => {
    setup({ album: album({ coverId: 'p1' }) });
    expect(screen.getByText('¡Perfecto! El álbum está en la web')).toBeTruthy();
  });
});

describe('fotos', () => {
  it('quitar una foto se puede deshacer (en su sitio y como portada)', async () => {
    const { flash } = setup({ album: album({ coverId: 'p2' }) });
    await userEvent.click(screen.getByLabelText('Quitar la foto 2'));
    expect(photoCount()).toBe('2 Fotos · 2');
    const [kind, text, action] = flash.mock.calls.at(-1)!;
    expect([kind, text, action.label]).toEqual(['ok', 'Foto 2 quitada. Se borra al guardar.', 'Deshacer']);
    act(() => action.run());
    expect(photoCount()).toBe('2 Fotos · 3');
    expect(screen.getByRole('button', { name: 'Foto 2, portada. Arrastra para moverla.' })).toBeTruthy();
  });

  it('deshacer después de guardar avisa de que la foto ya se borró', async () => {
    const { flash } = setup({ album: album() });
    await userEvent.click(screen.getByLabelText('Quitar la foto 1'));
    const action = flash.mock.calls.at(-1)![2];
    await userEvent.click(saveButton());
    act(() => action.run());
    expect(flash).toHaveBeenLastCalledWith('err', 'Ya se había guardado: esa foto está borrada. Vuelve a subirla si la quieres.');
    expect(photoCount()).toBe('2 Fotos · 2');
  });

  it('★ cambia la portada (y la vista de portada); ⇤ la pone la primera', async () => {
    const { save, container } = setup({ album: album() });
    await userEvent.click(screen.getByLabelText('Usar la foto 3 como portada'));
    expect(container.querySelector('.adm-cover')?.getAttribute('src')).toBe('/photos/albums/boda/p3-mid.jpg');
    await userEvent.click(screen.getByLabelText('Poner la foto 3 la primera'));
    await userEvent.click(saveButton());
    expect(save.mock.calls[0][0]).toMatchObject({ coverId: 'p3' });
    expect(save.mock.calls[0][0].photos.map((p: AlbumPhoto) => p.id)).toEqual(['p3', 'p1', 'p2']);
  });

  it('sin fotos: zona para soltar y portada vacía', () => {
    const { container } = setup({ album: album({ photos: [] }) });
    expect(screen.getByText('Arrastra aquí las fotos desde tu carpeta')).toBeTruthy();
    expect(container.querySelector('.adm-cover--empty')?.textContent).toBe('Aquí verás la portada');
  });
});

describe('subida', () => {
  it('sube en orden de nombre, guarda solo y avisa', async () => {
    const { api, save, flash, container } = setup({ album: album({ photos: [], coverId: null, slug: '' , title: 'Boda Ana' }) });
    selectFiles(container, [jpg('IMG_10.jpg'), jpg('IMG_2.jpg'), new File(['x'], 'notas.txt', { type: 'text/plain' })]);
    await waitFor(() => expect(flash).toHaveBeenCalled());
    expect(api).toHaveBeenCalledTimes(2);
    const sentNames = api.mock.calls.map((c) => ((c[1] as RequestInit).body as FormData).get('file') as File).map((f) => f.name);
    expect(sentNames.sort()).toEqual(['IMG_10.jpg', 'IMG_2.jpg']);
    expect(((api.mock.calls[0][1] as RequestInit).body as FormData).get('albumSlug')).toBe('boda-ana');
    const savedAlbum = save.mock.calls[0][0];
    expect(savedAlbum.photos.map((p: AlbumPhoto) => p.id)).toEqual(['n1', 'n2']);
    expect(savedAlbum.coverId).toBe('n1');
    expect(flash).toHaveBeenLastCalledWith('ok', '2 fotos añadidas y guardadas.');
    expect(photoCount()).toBe('2 Fotos · 2');
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2);
  });

  it('si alguna falla, guarda las demás y dice cuántas faltan', async () => {
    const { flash, save, container } = setup({ album: album({ photos: [] }), upload: async (n) => { if (n === 2) throw new Error('413'); return { photo: uploaded(`n${n}`) }; } });
    selectFiles(container, [jpg('a.jpg'), jpg('b.jpg')]);
    await waitFor(() => expect(flash).toHaveBeenCalled());
    expect(save.mock.calls[0][0].photos).toHaveLength(1);
    expect(flash).toHaveBeenLastCalledWith('err', '1 foto subida y 1 con error. Vuelve a subir las que faltan.');
  });

  it('si no se puede guardar tras subir, no dice «guardadas» y las fotos quedan como cambio sin guardar', async () => {
    const { flash, save, container } = setup({ album: album({ photos: [] }), save: async () => null });
    selectFiles(container, [jpg('a.jpg')]);
    await waitFor(() => expect(save).toHaveBeenCalled());
    await waitFor(() => expect(photoCount()).toBe('2 Fotos · 1'));
    expect(flash.mock.calls.some(([kind]) => kind === 'ok')).toBe(false);
    expect(saveButton().textContent).toBe('Guardar cambios'); // se puede reintentar
    expect(container.querySelector('.adm-savebar')?.className).toBe('adm-savebar is-on');
  });

  it('archivos que no son fotos: aviso y nada más', () => {
    const { flash, api, container } = setup();
    selectFiles(container, [new File(['x'], 'doc.pdf', { type: 'application/pdf' })]);
    expect(flash).toHaveBeenCalledWith('err', 'Eso no parecen fotos. Elige archivos JPG o PNG.');
    expect(api).not.toHaveBeenCalled();
  });

  it('mientras sube: progreso, sin guardar y sin salir', async () => {
    let finish!: () => void;
    const { flash, onBack, container } = setup({ upload: () => new Promise((r) => { finish = () => r({ photo: uploaded('n1') }); }) });
    selectFiles(container, [jpg('a.jpg')]);
    await waitFor(() => expect(screen.getByRole('progressbar')).toBeTruthy());
    expect(screen.getByText('Subiendo 0 de 1… No cierres esta pestaña.')).toBeTruthy();
    expect(container.querySelector('.adm-photo--pending img')?.getAttribute('src')).toBe('blob:preview');
    await userEvent.click(screen.getByRole('button', { name: '← Todos los álbumes' }));
    expect(flash).toHaveBeenLastCalledWith('err', 'Espera a que terminen de subirse las fotos.');
    expect(onBack).not.toHaveBeenCalled();
    await act(async () => finish());
    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull());
  });

  it('soltar fotos en cualquier parte de la ventana: aviso y subida', async () => {
    const { api } = setup();
    const drag = (type: string, files: File[] = []) => {
      const e = new Event(type, { cancelable: true });
      Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files } });
      act(() => { window.dispatchEvent(e); });
    };
    drag('dragenter');
    expect(screen.getByText('Suelta las fotos')).toBeTruthy();
    expect(screen.getByText('para añadirlas a «Boda en Marbella»')).toBeTruthy();
    drag('drop', [jpg('a.jpg')]);
    expect(screen.queryByText('Suelta las fotos')).toBeNull();
    await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  });
});

describe('volver a la lista', () => {
  it('sin cambios vuelve directamente', async () => {
    const { onBack } = setup();
    await userEvent.click(screen.getByRole('button', { name: '← Todos los álbumes' }));
    expect(onBack).toHaveBeenCalled();
  });

  it('con cambios pregunta antes', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const { onBack } = setup();
    await userEvent.type(screen.getByLabelText(/^Lugar/), 'x');
    await userEvent.click(screen.getByRole('button', { name: '← Todos los álbumes' }));
    expect(onBack).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '← Todos los álbumes' }));
    expect(onBack).toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith('Tienes cambios sin guardar. ¿Salir sin guardarlos?');
  });

  it('con cambios sin guardar, cerrar la pestaña pide confirmación', async () => {
    setup();
    const leave = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };
    expect(leave()).toBe(false);
    await userEvent.type(screen.getByLabelText(/^Lugar/), 'x');
    expect(leave()).toBe(true);
  });
});
