// @vitest-environment happy-dom
// Vista previa de Google (src/components/seo/GooglePreview.tsx): resultado, avisos, nota y ancho del título.
import { describe, expect, it, vi } from 'vitest';
import { render, renderHook, screen } from '@testing-library/react';
import { CheckList, GooglePreview, ScoreBadge, useTitleWidth } from '../../../src/components/seo/GooglePreview';

describe('GooglePreview', () => {
  it('pinta nombre del sitio, ruta, título y descripción', () => {
    const { container } = render(<GooglePreview title="Bodas | Maria Kokulina" description="Fotografía de bodas." url="https://mariakokulina.com/es/bodas/" />);
    expect(screen.getByText('Maria Kokulina Photography')).toBeTruthy();
    expect(screen.getByText(/https:\/\/mariakokulina\.com › es › bodas/)).toBeTruthy();
    expect(container.querySelector('.gp-title')!.textContent).toBe('Bodas | Maria Kokulina');
    expect(container.querySelector('.gp-desc')!.textContent).toBe('Fotografía de bodas.');
    expect(container.querySelector('.gp--desktop')).toBeTruthy();
  });

  it('avisa en rojo si falta el título o la descripción', () => {
    const { container } = render(<GooglePreview title="" description="" url="https://mariakokulina.com/es/" />);
    expect(container.querySelector('.gp-title.is-empty')!.textContent).toContain('Sin título');
    expect(container.querySelector('.gp-desc.is-empty')!.textContent).toContain('Sin descripción');
  });

  it('la miniatura solo sale en móvil', () => {
    const { container, rerender } = render(<GooglePreview title="t" description="d" url="https://x.com/" image="/thumb.jpg" />);
    expect(container.querySelector('.gp-thumb')).toBeNull();
    rerender(<GooglePreview title="t" description="d" url="https://x.com/" image="/thumb.jpg" device="mobile" />);
    expect(container.querySelector('.gp--mobile .gp-thumb')!.getAttribute('src')).toBe('/thumb.jpg');
  });

  it('inyecta su hoja de estilos una sola vez', () => {
    render(<><GooglePreview title="a" description="b" url="https://x.com/" /><GooglePreview title="c" description="d" url="https://x.com/" /></>);
    expect(document.querySelectorAll('#gp-styles')).toHaveLength(1);
  });
});

describe('CheckList', () => {
  const checks = [
    { level: 'ok', text: 'Bien' },
    { level: 'warn', text: 'Ojo' },
    { level: 'error', text: 'Mal' },
  ] as const;

  it('una línea por comprobación con su icono y su color', () => {
    const { container } = render(<CheckList checks={[...checks]} />);
    const items = container.querySelectorAll('li');
    expect([...items].map((li) => li.className)).toEqual(['gp-check gp-check--ok', 'gp-check gp-check--warn', 'gp-check gp-check--error']);
    expect(items[0].textContent).toBe('✓Bien');
  });

  it('en modo compacto oculta las correctas y, si no queda nada, dice «Todo en orden»', () => {
    const { container, rerender } = render(<CheckList checks={[...checks]} compact />);
    expect(container.querySelectorAll('li')).toHaveLength(2);
    rerender(<CheckList checks={[{ level: 'ok', text: 'Bien' }]} compact />);
    expect(screen.getByText(/Todo en orden/)).toBeTruthy();
  });

  it('sin comprobaciones y sin compacto no pinta nada', () => {
    const { container } = render(<CheckList checks={[]} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('ScoreBadge', () => {
  it.each([[100, 'good'], [85, 'good'], [70, 'fair'], [59, 'poor']])('nota %i → %s', (score, tone) => {
    const { container } = render(<ScoreBadge score={score} />);
    const badge = container.querySelector('.gp-score')!;
    expect(badge.className).toBe(`gp-score gp-score--${tone}`);
    expect(badge.textContent).toBe(String(score));
  });
});

describe('useTitleWidth', () => {
  it('mide el título con la fuente de Google (20 px Arial)', () => {
    const ctx = { font: '', measureText: vi.fn((t: string) => ({ width: t.length * 10.4 })) };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
    const { result } = renderHook(() => useTitleWidth('Hola'));
    expect(result.current).toBe(42);
    expect(ctx.font).toBe('20px Arial, sans-serif');
  });

  it('sin canvas devuelve null', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    const { result } = renderHook(() => useTitleWidth('Hola'));
    expect(result.current).toBeNull();
  });
});
