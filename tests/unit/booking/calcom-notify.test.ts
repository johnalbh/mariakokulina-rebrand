// Enlace de la videollamada (Cal.com) y avisos al cliente (fase 1: solo consola).
import { describe, expect, it, vi } from 'vitest';
import { callNotes, prefillCallNotes } from '../../../src/lib/booking/calcom';
import { notifyClient } from '../../../src/lib/booking/notify';

const LINK = 'https://cal.com/mariakokulina/llamada-conexion';

describe('CONNECTION_CALL_LINK', () => {
  async function load() {
    vi.resetModules();
    return (await import('../../../src/lib/booking/calcom')).CONNECTION_CALL_LINK;
  }

  it('usa el evento de Cal.com de Maria por defecto', async () => {
    vi.stubEnv('PUBLIC_CALCOM_EMBED_LINK', '');
    expect(await load()).toBe(LINK);
  });

  it('se puede cambiar con PUBLIC_CALCOM_EMBED_LINK', async () => {
    vi.stubEnv('PUBLIC_CALCOM_EMBED_LINK', 'https://cal.com/otra/llamada');
    expect(await load()).toBe('https://cal.com/otra/llamada');
  });
});

describe('prefillCallNotes', () => {
  it('sin notas devuelve el enlace intacto', () => {
    expect(prefillCallNotes(LINK, '')).toBe(LINK);
    expect(prefillCallNotes(LINK, '  \n ')).toBe(LINK);
  });

  it('añade las notas codificadas en el parámetro notes', () => {
    const url = new URL(prefillCallNotes(LINK, 'Fecha: 2027-06-12\nLugar: Finca & Co'));
    expect(url.origin + url.pathname).toBe(LINK);
    expect(url.searchParams.get('notes')).toBe('Fecha: 2027-06-12\nLugar: Finca & Co');
  });

  it('conserva los parámetros que ya tuviera el enlace y sustituye unas notas anteriores', () => {
    const url = new URL(prefillCallNotes(`${LINK}?month=2027-06&notes=viejas`, 'nuevas'));
    expect(url.searchParams.get('month')).toBe('2027-06');
    expect(url.searchParams.getAll('notes')).toEqual(['nuevas']);
  });

  it('con un enlace que no es una URL absoluta lo devuelve tal cual', () => {
    expect(prefillCallNotes('/llamada', 'hola')).toBe('/llamada');
  });
});

describe('callNotes', () => {
  it('una línea «etiqueta: valor» por respuesta rellenada, recortada', () => {
    expect(callNotes([['Wedding date', '2027-06-12'], ['Venue', undefined], ['Approximate budget', ' 3000 ']])).toBe(
      'Wedding date: 2027-06-12\nApproximate budget: 3000',
    );
  });

  it('vacío si no hay respuestas útiles', () => {
    expect(callNotes([])).toBe('');
    expect(callNotes([['Venue', '   '], ['Budget', '']])).toBe('');
  });
});

describe('notifyClient', () => {
  it('de momento solo registra el aviso en consola', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const opts = { channel: 'web', bookingId: 'b-1', event: 'deposit_paid', email: 'ana@example.com' } as const;
    await expect(notifyClient(opts)).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledWith('[notify]', opts);
  });
});
