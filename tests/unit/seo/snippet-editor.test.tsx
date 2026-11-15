// @vitest-environment happy-dom
// Editor del snippet de Google (src/components/seo/SnippetEditor.tsx): pestañas ES·EN·UK, campos,
// marcadores de posición, contadores, vista previa y comprobaciones.
import { describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SnippetEditor, { type SnippetEditorProps } from '../../../src/components/seo/SnippetEditor';
import { kw, type SnippetValue } from '../../../src/lib/seo/snippet';

const url = (lang: string) => `https://mariakokulina.com/${lang}/bodas/`;
const TITLE = 'Fotógrafa de bodas en Málaga y Marbella | Maria Kokulina';
const DESC = 'Bodas, parejas y familias en Málaga, Marbella y la Costa del Sol. Fotografía editorial en luz natural, en tu idioma. Consulta tu fecha hoy.';

function setup(props: Partial<SnippetEditorProps> = {}) {
  const onChange = vi.fn();
  const utils = render(<SnippetEditor value={{}} onChange={onChange} url={url} fallback="es" {...props} />);
  return { onChange, ...utils };
}

const titleInput = () => screen.getByLabelText(/Título en Google/) as HTMLInputElement;
const descInput = () => screen.getByLabelText(/Descripción/) as HTMLTextAreaElement;

describe('SnippetEditor', () => {
  it('pestañas de idioma con el nombre completo; español abierto al empezar', () => {
    setup();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Español', 'English', 'Українська']);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Así se verá en Google · Español/)).toBeTruthy();
  });

  it('cada pestaña lleva un punto con el color de su nota', () => {
    const value: SnippetValue = { title: { es: TITLE }, description: { es: DESC } };
    const { container } = setup({ value, focus: (lang) => (lang === 'uk' ? [kw('Ronda'), kw('Nerja'), kw('Mijas')] : [kw('Ronda')]) });
    const dots = [...container.querySelectorAll('.se-dot')].map((d) => d.className);
    expect(dots[0]).toBe('se-dot se-dot--good'); // 100 − 15 (Ronda)
    expect(dots[1]).toBe('se-dot se-dot--fair'); // además, cae al español → «Sin traducir»
    expect(dots[2]).toBe('se-dot se-dot--poor');
  });

  it('al escribir guarda solo el idioma abierto, sin perder lo demás', () => {
    const { onChange } = setup({ value: { title: { en: 'EN' }, description: { es: 'D' } } });
    fireEvent.change(titleInput(), { target: { value: 'Nuevo' } });
    expect(onChange).toHaveBeenLastCalledWith({ title: { en: 'EN', es: 'Nuevo' }, description: { es: 'D' } });
    fireEvent.change(descInput(), { target: { value: 'Desc' } });
    expect(onChange).toHaveBeenLastCalledWith({ title: { en: 'EN' }, description: { es: 'Desc' } });
  });

  it('cambiar de pestaña cambia el idioma que se edita y la URL de la vista previa', async () => {
    const onChange = vi.fn();
    function Host() {
      const [value, setValue] = useState<SnippetValue>({});
      return <SnippetEditor value={value} onChange={(v) => { onChange(v); setValue(v); }} url={url} fallback="es" />;
    }
    render(<Host />);
    await userEvent.click(screen.getByRole('tab', { name: 'Українська' }));
    expect(screen.getByText(/› uk › bodas/)).toBeTruthy();
    fireEvent.change(titleInput(), { target: { value: 'Весілля' } });
    expect(onChange).toHaveBeenLastCalledWith({ title: { uk: 'Весілля' } });
    expect(titleInput().value).toBe('Весілля');
  });

  it("marcador de posición: texto español en otros idiomas (fallback 'es') o el automático ('auto')", () => {
    const { unmount } = setup({ value: { title: { es: 'Título ES' } }, lang: 'en' });
    expect(titleInput().placeholder).toBe('Vacío = español: Título ES');
    unmount();
    setup({ fallback: 'auto', auto: () => ({ title: 'Auto T', description: 'Auto D' }) });
    expect(titleInput().placeholder).toBe('Automático: Auto T');
    expect(descInput().placeholder).toBe('Automático: Auto D');
  });

  it('marcador de posición genérico en español sin texto', () => {
    setup();
    expect(titleInput().placeholder).toBe('Servicio + lugar | Maria Kokulina');
    expect(descInput().placeholder).toContain('120–160');
  });

  it('idioma controlado desde fuera (editor de álbumes)', async () => {
    const onLang = vi.fn();
    setup({ lang: 'en', onLang });
    expect(screen.getByRole('tab', { name: 'English' }).getAttribute('aria-selected')).toBe('true');
    await userEvent.click(screen.getByRole('tab', { name: 'Español' }));
    expect(onLang).toHaveBeenCalledWith('es');
  });

  it('contadores de caracteres con su color', () => {
    const { container } = setup({ value: { title: { es: 'x'.repeat(70) }, description: { es: DESC } } });
    const meters = [...container.querySelectorAll('.se-meter')];
    expect(meters[0].textContent).toBe('70 / 60');
    expect(meters[0].className).toContain('se-meter--poor');
    expect(meters[1].className).toContain('se-meter--good');
  });

  it('comprobaciones, avisos extra, palabras clave y nota', () => {
    const { container } = setup({
      value: { title: { es: TITLE }, description: { es: DESC } },
      focus: () => [kw('Ronda')],
      extraChecks: () => [{ level: 'warn', text: 'Aviso del álbum' }],
    });
    expect(screen.getByText('Aviso del álbum')).toBeTruthy();
    expect(screen.getByText(/No aparece «Ronda»/)).toBeTruthy();
    expect(container.querySelector('.gp-score')!.textContent).toBe('70');
  });

  it('cambia la vista previa entre ordenador y móvil (con miniatura)', async () => {
    const { container } = setup({ image: '/thumb.jpg' });
    expect(container.querySelector('.gp--desktop')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Móvil' }));
    expect(container.querySelector('.gp--mobile .gp-thumb')).toBeTruthy();
  });

  it('muestra la ayuda si la hay', () => {
    setup({ hint: 'Texto de ayuda' });
    expect(screen.getByText('Texto de ayuda')).toBeTruthy();
  });
});
