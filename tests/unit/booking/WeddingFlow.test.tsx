// @vitest-environment happy-dom
// Reserva de boda (/bodas): reservar fecha con la señal o hablar antes por videollamada (Cal.com).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import WeddingFlow from '../../../src/components/booking/WeddingFlow';
import { WEDDING_COPY } from '../../../src/components/booking/copy';
import { WEDDING_SESSION } from '../../../src/lib/booking/sessionTypes';
import type { Lang, SessionType } from '../../../src/lib/booking/types';

const CAL = 'https://cal.com/mariakokulina/llamada-conexion';
const fetchMock = vi.fn<typeof fetch>();
let assign: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

function setup(lang: Lang = 'es', session: SessionType = WEDDING_SESSION) {
  const user = userEvent.setup();
  const utils = render(<WeddingFlow lang={lang} calLink={CAL} session={session} />);
  return { user, ...utils };
}

const scheduleLink = () => screen.getByRole('link', { name: 'Agendar videollamada →' }) as HTMLAnchorElement;

describe('portada del flujo', () => {
  it('muestra la boda, la frase y las dos opciones', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Boda' })).toBeTruthy();
    expect(screen.getByText('Tu boda en la Costa del Sol, en el idioma de tus emociones.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reservar mi fecha/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Prefiero que hablemos antes/ })).toBeTruthy();
  });

  it('no añade un segundo h1 a /bodas (va dentro de la sección «Reserva tu fecha»)', async () => {
    const { user, container } = setup();
    expect(container.querySelector('h1')).toBeNull();
    expect(screen.getByRole('heading', { level: 3, name: 'Boda' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reservar mi fecha/ }));
    expect(container.querySelector('h1')).toBeNull();
    expect(screen.getByRole('heading', { level: 3, name: 'Reserva tu fecha de boda' })).toBeTruthy();
  });

  it.each([
    ['en', 'Wedding'],
    ['uk', 'Весілля'],
  ] as const)('se traduce (%s)', (lang, name) => {
    setup(lang);
    expect(screen.getByRole('heading', { name })).toBeTruthy();
    expect(screen.getByRole('button', { name: new RegExp(WEDDING_COPY[lang].talkCta) })).toBeTruthy();
    expect(screen.getByText(WEDDING_COPY[lang].lede)).toBeTruthy();
  });
});

describe('reservar la fecha', () => {
  async function openReserve(lang: Lang = 'es', session?: SessionType) {
    const ctx = setup(lang, session);
    await ctx.user.click(screen.getByRole('button', { name: new RegExp(WEDDING_COPY[lang].reserveCta) }));
    return ctx;
  }

  it('muestra el precio «desde», los campos con etiqueta y la señal', async () => {
    const { container } = await openReserve();
    expect(screen.getByText('Colecciones desde €1500')).toBeTruthy();
    for (const label of ['Fecha de la boda', 'Lugar / venue', 'Estilo que buscáis', '¿Qué es lo que más os importa?', 'Nombre', 'Email', 'WhatsApp']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    expect((screen.getByLabelText('Fecha de la boda') as HTMLInputElement).type).toBe('date');
    expect(container.querySelector('.bk2-summary')?.textContent).toBe('Señal de reserva€500');
    expect(screen.getByRole('button', { name: 'Pagar señal · €500' })).toBeTruthy();
  });

  it('valida los datos de contacto en su idioma sin llamar a la API', async () => {
    const { user } = await openReserve('en');
    await user.click(screen.getByRole('button', { name: 'Pay retainer · €500' }));
    expect(screen.getByText('Please fill name, email and WhatsApp.')).toBeTruthy();
    await user.type(screen.getByLabelText('Name'), 'Luis');
    await user.type(screen.getByLabelText('Email'), 'luis@');
    await user.type(screen.getByLabelText('WhatsApp'), '+34600');
    await user.click(screen.getByRole('button', { name: 'Pay retainer · €500' }));
    expect(screen.getByText('Please check your email address.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('envía la sesión recibida (no un slug fijo), las respuestas y redirige al pago', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ url: '/es/reservar/gracias?mock=1', bookingId: 'b' })));
    const { user } = await openReserve('es', { ...WEDDING_SESSION, slug: 'boda-destino' });
    await user.type(screen.getByLabelText('Fecha de la boda'), '2027-06-12');
    await user.type(screen.getByLabelText('Lugar / venue'), 'Finca La Concepción');
    await user.type(screen.getByLabelText('¿Qué es lo que más os importa?'), 'La familia');
    await user.type(screen.getByLabelText('Nombre'), 'Luis');
    await user.type(screen.getByLabelText('Email'), 'luis@example.com');
    await user.type(screen.getByLabelText('WhatsApp'), '+34600000001');
    await user.click(screen.getByRole('button', { name: 'Pagar señal · €500' }));

    const body = JSON.parse(String(fetchMock.mock.calls[0][1]?.body));
    expect(body.sessionSlug).toBe('boda-destino');
    expect(body.lang).toBe('es');
    expect(body.client).toMatchObject({ name: 'Luis', email: 'luis@example.com', channel: 'whatsapp', language: 'es' });
    expect(body.answers).toEqual({ date: '2027-06-12', location: 'Finca La Concepción', priorities: 'La familia' });
    expect(assign).toHaveBeenCalledWith('/es/reservar/gracias?mock=1');
  });

  it('si la API falla muestra el error traducido', async () => {
    fetchMock.mockResolvedValue(new Response('{"error":"Checkout failed"}', { status: 500 }));
    const { user } = await openReserve();
    await user.type(screen.getByLabelText('Nombre'), 'Luis');
    await user.type(screen.getByLabelText('Email'), 'luis@example.com');
    await user.type(screen.getByLabelText('WhatsApp'), '+34600');
    await user.click(screen.getByRole('button', { name: 'Pagar señal · €500' }));
    expect(await screen.findByText('No se ha podido iniciar el pago. Inténtalo de nuevo.')).toBeTruthy();
  });

  it('«Atrás» vuelve a la portada y borra el error', async () => {
    const { user, container } = await openReserve();
    await user.click(screen.getByRole('button', { name: 'Pagar señal · €500' }));
    expect(container.querySelector('.bk2-err')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '← Atrás' }));
    expect(screen.getByRole('button', { name: /Reservar mi fecha/ })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reservar mi fecha/ }));
    expect(container.querySelector('.bk2-err')).toBeNull();
  });
});

describe('hablar antes (videollamada)', () => {
  async function openTalk() {
    const ctx = setup();
    await ctx.user.click(screen.getByRole('button', { name: /Prefiero que hablemos antes/ }));
    return ctx;
  }

  it('enlaza a Cal.com en otra pestaña, tal cual si no se ha rellenado nada', async () => {
    await openTalk();
    const link = scheduleLink();
    expect(link.getAttribute('href')).toBe(CAL);
    expect(link.target).toBe('_blank');
    expect(link.rel).toBe('noopener');
    expect(screen.getByText(/Tras la llamada te envío una propuesta personalizada/)).toBeTruthy();
  });

  it('lleva fecha, lugar y presupuesto a las notas de la cita (antes se perdían)', async () => {
    const { user } = await openTalk();
    await user.type(screen.getByLabelText('Fecha de la boda'), '2027-06-12');
    await user.type(screen.getByLabelText('Lugar / venue'), 'Ronda');
    await user.type(screen.getByLabelText('Presupuesto orientativo'), '3000 €');
    const url = new URL(scheduleLink().href);
    expect(url.origin + url.pathname).toBe(CAL);
    expect(url.searchParams.get('notes')).toBe('Fecha de la boda: 2027-06-12\nLugar / venue: Ronda\nPresupuesto orientativo: 3000 €');
  });

  it('«Atrás» vuelve a la portada', async () => {
    const { user } = await openTalk();
    await user.click(screen.getByRole('button', { name: '← Atrás' }));
    expect(screen.getByRole('button', { name: /Prefiero que hablemos antes/ })).toBeTruthy();
  });
});
