// @vitest-environment happy-dom
// Campo de Keystatic «Cómo sale en Google» (src/lib/seo/keystatic.tsx): lectura, guardado y editor.
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { googleSnippet, type GoogleSnippet } from '../../../src/lib/seo/keystatic';

const EMPTY: GoogleSnippet = { title: { es: '', en: '', uk: '' }, description: { es: '', en: '', uk: '' } };

describe('googleSnippet: lectura y guardado', () => {
  const field = googleSnippet({ path: 'bodas', fallback: 'es' });

  it('es un campo de formulario con la etiqueta por defecto', () => {
    expect(field.kind).toBe('form');
    expect(field.label).toBe('Cómo sale en Google');
    expect(googleSnippet({ path: '', fallback: 'es', label: 'Otro' }).label).toBe('Otro');
  });

  it('valor inicial: los tres idiomas vacíos (cada vez un objeto nuevo)', () => {
    expect(field.defaultValue()).toEqual(EMPTY);
    expect(field.defaultValue()).not.toBe(field.defaultValue());
  });

  it('lee lo guardado y rellena los idiomas que falten', () => {
    expect(field.parse({ title: { es: 'Hola', en: 3 }, description: { uk: 'Привіт', fr: 'x' } })).toEqual({
      title: { es: 'Hola', en: '', uk: '' },
      description: { es: '', en: '', uk: 'Привіт' },
    });
  });

  it.each([undefined, null, 'texto', 42, [], { title: 'no es objeto' }])('tolera datos rotos (%j)', (raw) => {
    expect(field.parse(raw as never)).toEqual(EMPTY);
  });

  it('el lector de la web usa el mismo parse', () => {
    expect(field.reader.parse({ title: { es: 'A' } } as never)).toEqual({ ...EMPTY, title: { es: 'A', en: '', uk: '' } });
  });

  it('guarda una copia con la misma forma', () => {
    const value: GoogleSnippet = { title: { es: 'T', en: '', uk: '' }, description: { es: 'D', en: 'E', uk: '' } };
    const { value: saved } = field.serialize(value);
    expect(saved).toEqual(value);
    expect(saved).not.toBe(value);
    expect(field.validate(value)).toBe(value);
  });
});

describe('googleSnippet: editor', () => {
  it('pinta la vista previa con la URL de la página y guarda al escribir sin perder los otros idiomas', () => {
    const field = googleSnippet({ path: 'bodas', fallback: 'es', hint: 'Ayuda' });
    const onChange = vi.fn();
    const value: GoogleSnippet = { title: { es: '', en: 'Wedding', uk: '' }, description: { ...EMPTY.description } };
    const Input = field.Input as unknown as (p: { value: GoogleSnippet; onChange: (v: GoogleSnippet) => void }) => JSX.Element;
    render(<Input value={value} onChange={onChange} />);
    expect(screen.getByText('Ayuda')).toBeTruthy();
    expect(screen.getByText(/mariakokulina\.com › es › bodas/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Título en Google/), { target: { value: 'Bodas' } });
    expect(onChange).toHaveBeenCalledWith({ title: { es: 'Bodas', en: 'Wedding', uk: '' }, description: EMPTY.description });
  });

  it('en una colección cambia {slug} por el de la entrada abierta en Keystatic', () => {
    window.history.pushState({}, '', '/keystatic/collection/cities/item/m%C3%A1laga');
    const field = googleSnippet({ path: 'fotografa/{slug}', fallback: 'auto', auto: () => ({ title: 'Auto', description: '' }) });
    const Input = field.Input as unknown as (p: { value: GoogleSnippet; onChange: () => void }) => JSX.Element;
    render(<Input value={EMPTY} onChange={() => {}} />);
    expect(screen.getByText(/› es › fotografa › málaga/)).toBeTruthy();
    window.history.pushState({}, '', '/');
  });
});
