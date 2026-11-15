// @vitest-environment happy-dom
// Piezas pequeñas del panel (ui.tsx) y hooks de ventana (hooks.ts).
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Field, Steps, Switch, Toast } from '../../../src/components/admin/albums/ui';
import { useFileDrop, useLeaveWarning } from '../../../src/components/admin/albums/hooks';

describe('Field', () => {
  it('etiqueta, contenido y ayuda; ancho opcional', () => {
    const { container } = render(<Field label="Lugar" help="Ej.: Marbella" wide><input /></Field>);
    expect(screen.getByLabelText(/^Lugar/).tagName).toBe('INPUT'); // el nombre accesible incluye la ayuda
    expect(screen.getByText('Ej.: Marbella').className).toBe('adm-help');
    expect(container.querySelector('label')?.className).toBe('adm-field adm-field--wide');
  });

  it('sin ayuda no pinta el texto de ayuda', () => {
    const { container } = render(<Field label="X"><input /></Field>);
    expect(container.querySelector('.adm-help')).toBeNull();
    expect(container.querySelector('label')?.className).toBe('adm-field');
  });
});

describe('Switch', () => {
  it('muestra el texto del estado y avisa del cambio', async () => {
    const onChange = vi.fn();
    const { rerender } = render(<Switch checked={false} onChange={onChange} on="Visible" off="Oculto" help="ayuda" />);
    expect(screen.getByText('Oculto')).toBeTruthy();
    await userEvent.click(screen.getByRole('switch'));
    expect(onChange).toHaveBeenCalledWith(true);
    rerender(<Switch checked onChange={onChange} on="Visible" off="Oculto" />);
    expect(screen.getByText('Visible')).toBeTruthy();
    expect(screen.getByRole('switch').closest('label')?.className).toBe('adm-switch is-on');
  });

  it('desactivado no cambia', async () => {
    const onChange = vi.fn();
    render(<Switch checked={false} onChange={onChange} on="Sí" off="No" disabled />);
    await userEvent.click(screen.getByRole('switch'));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('switch').closest('label')?.className).toContain('is-disabled');
  });
});

describe('Toast', () => {
  it('nada sin mensaje', () => {
    const { container } = render(<Toast msg={null} onClose={vi.fn()} />);
    expect(container.innerHTML).toBe('');
  });

  it('aviso con icono según el tipo y botón para cerrarlo', async () => {
    const onClose = vi.fn();
    render(<Toast msg={{ kind: 'err', text: 'Falló' }} onClose={onClose} />);
    expect(screen.getByRole('status').className).toBe('adm-toast adm-toast--err');
    expect(screen.getByText('!')).toBeTruthy();
    await userEvent.click(screen.getByLabelText('Cerrar aviso'));
    expect(onClose).toHaveBeenCalled();
  });

  it('«Deshacer» ejecuta la acción y cierra', async () => {
    const run = vi.fn();
    const onClose = vi.fn();
    render(<Toast msg={{ kind: 'ok', text: 'Quitada', action: { label: 'Deshacer', run } }} onClose={onClose} />);
    await userEvent.click(screen.getByText('Deshacer'));
    expect(run).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});

describe('Steps', () => {
  it('cuenta los hechos y los marca con ✓', () => {
    const { container } = render(<Steps title="Para publicar" steps={[{ done: true, text: 'Nombre' }, { done: false, text: 'Fotos' }]} />);
    expect(screen.getByText('1 de 2')).toBeTruthy();
    expect((container.querySelector('.adm-steps-bar span') as HTMLElement).style.width).toBe('50%');
    const items = container.querySelectorAll('li');
    expect(items[0].className).toBe('is-done');
    expect(items[0].textContent).toBe('✓Nombre');
    expect(items[1].textContent).toBe('2Fotos');
  });
});

describe('useLeaveWarning', () => {
  const unload = () => { const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; };

  it('solo pregunta al salir mientras está activo', () => {
    const { rerender, unmount } = renderHook(({ on }) => useLeaveWarning(on), { initialProps: { on: false } });
    expect(unload()).toBe(false);
    rerender({ on: true });
    expect(unload()).toBe(true);
    rerender({ on: false });
    expect(unload()).toBe(false);
    rerender({ on: true });
    unmount();
    expect(unload()).toBe(false);
  });
});

describe('useFileDrop', () => {
  const drag = (type: string, types: string[] = ['Files'], files: unknown = []) => {
    const e = new Event(type, { cancelable: true });
    Object.defineProperty(e, 'dataTransfer', { value: { types, files } });
    act(() => { window.dispatchEvent(e); });
    return e;
  };

  it('archivos encima de la ventana → aviso; al salir de todos los elementos, desaparece', () => {
    const { result } = renderHook(() => useFileDrop(true, vi.fn()));
    expect(drag('dragenter').defaultPrevented).toBe(true);
    drag('dragenter'); // entra en un hijo
    expect(result.current).toBe(true);
    drag('dragleave');
    expect(result.current).toBe(true);
    drag('dragleave');
    expect(result.current).toBe(false);
  });

  it('soltar entrega los archivos (con la función más reciente) y quita el aviso', () => {
    const first = vi.fn();
    const latest = vi.fn();
    const { result, rerender } = renderHook(({ cb }) => useFileDrop(true, cb), { initialProps: { cb: first } });
    rerender({ cb: latest });
    drag('dragenter');
    const files = ['foto'];
    expect(drag('drop', ['Files'], files).defaultPrevented).toBe(true);
    expect(latest).toHaveBeenCalledWith(files);
    expect(first).not.toHaveBeenCalled();
    expect(result.current).toBe(false);
  });

  it('arrastrar texto o elementos de la página no cuenta', () => {
    const onFiles = vi.fn();
    const { result } = renderHook(() => useFileDrop(true, onFiles));
    expect(drag('dragenter', ['text/plain']).defaultPrevented).toBe(false);
    expect(drag('dragover', ['text/plain']).defaultPrevented).toBe(false);
    drag('drop', ['text/plain']);
    expect(result.current).toBe(false);
    expect(onFiles).not.toHaveBeenCalled();
    expect(drag('dragover').defaultPrevented).toBe(true);
  });

  it('desactivado (solo lectura) no escucha nada', () => {
    const onFiles = vi.fn();
    const { result } = renderHook(() => useFileDrop(false, onFiles));
    drag('dragenter');
    drag('drop');
    expect(result.current).toBe(false);
    expect(onFiles).not.toHaveBeenCalled();
  });

  it('al desmontarse deja de escuchar', () => {
    const onFiles = vi.fn();
    const { unmount } = renderHook(() => useFileDrop(true, onFiles));
    unmount();
    const e = new Event('drop', { cancelable: true });
    Object.defineProperty(e, 'dataTransfer', { value: { types: ['Files'], files: [] } });
    fireEvent(window, e);
    expect(onFiles).not.toHaveBeenCalled();
  });
});
