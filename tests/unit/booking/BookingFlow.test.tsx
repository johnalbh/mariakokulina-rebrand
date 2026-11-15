// @vitest-environment happy-dom
// Reserva de sesiones (/reservar): elegir sesión, datos, validación en el idioma del cliente y pago.
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BookingFlow from '../../../src/components/booking/BookingFlow';
import { TRANSACTIONAL_SESSIONS, getSessionBySlug } from '../../../src/lib/booking/sessionTypes';
import type { Lang } from '../../../src/lib/booking/types';

const fetchMock = vi.fn<typeof fetch>();
const jsonResponse = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

let assign: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

function setup(lang: Lang = 'es') {
  const user = userEvent.setup();
  const utils = render(<BookingFlow lang={lang} sessions={TRANSACTIONAL_SESSIONS} />);
  return { user, ...utils };
}

/** Elige una sesión por su nombre visible. */
async function choose(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole('button', { name: new RegExp(name) }));
}

async function fillContact(user: ReturnType<typeof userEvent.setup>, email = 'ana@example.com') {
  await user.type(screen.getByLabelText('Nombre'), 'Ana Prueba');
  await user.type(screen.getByLabelText('Email'), email);
  await user.type(screen.getByLabelText('WhatsApp'), '+34600000000');
}

/** happy-dom no implementa PageTransitionEvent: un Event con `persisted` es lo que ve el listener. */
const pageshow = (persisted: boolean) => Object.assign(new Event('pageshow'), { persisted });

const payButton = () => screen.getByRole('button', { name: /Pagar señal/ });
const sentBody = () => JSON.parse(String(fetchMock.mock.calls[0][1]?.body));

describe('paso 1: elegir sesión', () => {
  it('muestra una tarjeta por sesión con nombre, duración, descripción y precio', () => {
    const { container } = setup();
    const cards = container.querySelectorAll('.bk2-card');
    expect(cards).toHaveLength(TRANSACTIONAL_SESSIONS.length);
    const family = getSessionBySlug('familia')!;
    const card = within(cards[0] as HTMLElement);
    expect(card.getByText('Sesión familiar')).toBeTruthy();
    expect(card.getByText(`60 min · ${family.blurb_i18n.es}`)).toBeTruthy();
    expect(card.getByText('desde €200')).toBeTruthy();
  });

  it('solo las sesiones con plazas limitadas llevan la etiqueta de plazas', () => {
    const { container } = setup();
    const badges = container.querySelectorAll('.bk2-badge');
    expect(badges).toHaveLength(1);
    expect(badges[0].textContent).toBe('Quedan 6 plazas');
  });

  it('traduce la página al idioma recibido', () => {
    setup('uk');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Забронюйте зйомку');
    expect(screen.getByText('Сімейна зйомка')).toBeTruthy();
    expect(screen.getByText('Залишилось місць: 6')).toBeTruthy();
  });

  it('marca el primer paso y, al elegir, el segundo', async () => {
    const { user, container } = setup();
    const steps = () => [...container.querySelectorAll('.bk2-step')].map((s) => s.classList.contains('is-on'));
    expect(steps()).toEqual([true, false]);
    await choose(user, 'Retrato');
    expect(steps()).toEqual([false, true]);
  });
});

describe('paso 2: datos y resumen', () => {
  it('cada campo tiene su etiqueta asociada (accesible por nombre)', async () => {
    const { user } = setup();
    await choose(user, 'Retrato');
    for (const label of ['Nombre', 'Email', 'WhatsApp', '¿Cuántas personas?', 'Ubicación deseada', 'Algo que quieras contarme (opcional)']) {
      expect(screen.getByLabelText(label)).toBeTruthy();
    }
    expect((screen.getByLabelText('Email') as HTMLInputElement).type).toBe('email');
    expect(screen.getByLabelText('Algo que quieras contarme (opcional)').tagName).toBe('TEXTAREA');
  });

  it('resume la sesión: señal hoy, resto el día y total', async () => {
    const { user, container } = setup();
    await choose(user, 'Retrato');
    const rows = [...container.querySelectorAll('.bk2-summary-row')].map((r) => r.textContent);
    expect(rows).toEqual(['SesiónRetrato', 'Señal hoy€40', 'Resto el día de la sesión€110', 'Retrato€150']);
    expect(payButton().textContent).toBe('Pagar señal · €40');
  });

  it('«Atrás» vuelve a la lista y borra el error', async () => {
    const { user, container } = setup();
    await choose(user, 'Retrato');
    await user.click(payButton());
    expect(container.querySelector('.bk2-err')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: '← Atrás' }));
    expect(container.querySelectorAll('.bk2-card').length).toBeGreaterThan(0);
    await choose(user, 'Retrato');
    expect(container.querySelector('.bk2-err')).toBeNull();
  });

  it('el canal de confirmación es WhatsApp por defecto y se puede cambiar', async () => {
    const { user } = setup();
    await choose(user, 'Retrato');
    const group = screen.getByRole('group', { name: '¿Cómo quieres que te confirme?' });
    const pressed = () => within(group).getAllByRole('button').map((b) => b.getAttribute('aria-pressed'));
    expect(pressed()).toEqual(['true', 'false', 'false']);
    await user.click(within(group).getByRole('button', { name: 'Email / web' }));
    expect(pressed()).toEqual(['false', 'true', 'false']);
    expect(within(group).getByRole('button', { name: 'Email / web' }).className).toContain('is-on');
  });

  it('pide el usuario de Telegram solo si se elige Telegram', async () => {
    const { user } = setup();
    await choose(user, 'Retrato');
    expect(screen.queryByLabelText('Tu usuario de Telegram')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Telegram' }));
    const tg = screen.getByLabelText('Tu usuario de Telegram') as HTMLInputElement;
    expect(tg.placeholder).toBe('@usuario');
  });
});

describe('validación antes de enviar', () => {
  it('sin datos muestra el aviso y no llama a la API', async () => {
    const { user } = setup();
    await choose(user, 'Retrato');
    await user.click(payButton());
    expect(screen.getByText('Completa nombre, email y WhatsApp.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('con un email incompleto avisa en su idioma y no llama a la API (antes Stripe fallaba con «Checkout failed»)', async () => {
    const { user } = setup();
    await choose(user, 'Retrato');
    await fillContact(user, 'ana@gmail');
    await user.click(payButton());
    expect(screen.getByText('Revisa el email: parece incompleto.')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('envío y pago', () => {
  it('envía la reserva y redirige a la URL de pago', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ url: 'https://checkout.stripe.com/c/pay/1', bookingId: 'b-1' }));
    const { user } = setup('es');
    await choose(user, 'Mini sesión');
    await fillContact(user);
    await user.type(screen.getByLabelText('¿Cuántas personas?'), '3');
    await user.type(screen.getByLabelText('Ubicación deseada'), 'Nerja');
    await user.click(screen.getByRole('button', { name: 'Telegram' }));
    await user.type(screen.getByLabelText('Tu usuario de Telegram'), '@ana');
    await user.click(payButton());

    expect(fetchMock.mock.calls[0][0]).toBe('/api/checkout');
    expect(sentBody()).toEqual({
      sessionSlug: 'mini',
      lang: 'es',
      client: { name: 'Ana Prueba', email: 'ana@example.com', phone_whatsapp: '+34600000000', telegram: '@ana', channel: 'telegram', language: 'es' },
      answers: { people: '3', location: 'Nerja' },
    });
    expect(assign).toHaveBeenCalledWith('https://checkout.stripe.com/c/pay/1');
  });

  it('mientras espera bloquea el botón con «Procesando…»', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const { user } = setup();
    await choose(user, 'Retrato');
    await fillContact(user);
    await user.click(payButton());
    const button = screen.getByRole('button', { name: 'Procesando…' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('si la API falla muestra un error en su idioma y desbloquea el botón', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ error: 'Checkout failed' }, 500));
    const { user } = setup('en');
    await choose(user, 'Portrait');
    await user.type(screen.getByLabelText('Name'), 'Ana');
    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('WhatsApp'), '+34600');
    await user.click(screen.getByRole('button', { name: /Pay deposit/ }));

    expect(await screen.findByText("The payment couldn't start. Please try again.")).toBeTruthy();
    expect(screen.queryByText('Checkout failed')).toBeNull();
    expect((screen.getByRole('button', { name: 'Pay deposit · €40' }) as HTMLButtonElement).disabled).toBe(false);
    expect(assign).not.toHaveBeenCalled();
  });

  it('si la respuesta no es JSON no enseña el error técnico (antes: «Unexpected token <…»)', async () => {
    fetchMock.mockResolvedValue(new Response('<!DOCTYPE html>504', { status: 504 }));
    const { user, container } = setup();
    await choose(user, 'Retrato');
    await fillContact(user);
    await user.click(payButton());
    await screen.findByText('No se ha podido iniciar el pago. Inténtalo de nuevo.');
    expect(container.textContent).not.toMatch(/Unexpected token|JSON/);
  });

  it('sin conexión muestra el mismo error en su idioma', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const { user } = setup('uk');
    await choose(user, 'Портрет');
    await user.type(screen.getByLabelText("Ім'я"), 'Ана');
    await user.type(screen.getByLabelText('Email'), 'ana@example.com');
    await user.type(screen.getByLabelText('WhatsApp'), '+380');
    await user.click(screen.getByRole('button', { name: /Сплатити завдаток/ }));
    expect(await screen.findByText('Не вдалося розпочати оплату. Спробуйте ще раз.')).toBeTruthy();
  });

  it('al volver de Stripe con «Atrás» (bfcache) el botón deja de estar bloqueado', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ url: 'https://checkout.stripe.com/c/pay/1', bookingId: 'b-1' }));
    const { user } = setup();
    await choose(user, 'Retrato');
    await fillContact(user);
    await user.click(payButton());
    expect((screen.getByRole('button', { name: 'Procesando…' }) as HTMLButtonElement).disabled).toBe(true);

    act(() => {
      window.dispatchEvent(pageshow(true));
    });
    expect((payButton() as HTMLButtonElement).disabled).toBe(false);
  });

  it('un pageshow normal (carga nueva) no cambia nada', async () => {
    fetchMock.mockReturnValue(new Promise(() => {}));
    const { user } = setup();
    await choose(user, 'Retrato');
    await fillContact(user);
    await user.click(payButton());
    act(() => {
      window.dispatchEvent(pageshow(false));
    });
    expect(screen.getByRole('button', { name: 'Procesando…' })).toBeTruthy();
  });
});
