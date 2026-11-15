// @vitest-environment happy-dom
// /reservar/gracias: qué pasos siguientes se muestran según la URL de vuelta del pago.
import { beforeEach, describe, expect, it } from 'vitest';
import { revealNextSteps } from '../../../src/lib/booking/thanks';

beforeEach(() => {
  document.body.innerHTML = `
    <div class="bk2-next" data-channel="whatsapp" hidden></div>
    <div class="bk2-next" data-channel="telegram" hidden></div>
    <div class="bk2-next" data-channel="web" hidden></div>
    <div class="bk2-next" id="connectionCall" hidden></div>`;
});

const visible = () =>
  [...document.querySelectorAll('.bk2-next')].filter((el) => !el.hasAttribute('hidden')).map((el) => (el as HTMLElement).dataset.channel ?? el.id);

describe('revealNextSteps', () => {
  it.each(['whatsapp', 'telegram', 'web'])('?ch=%s muestra solo ese canal', (channel) => {
    revealNextSteps(document, `?b=1&s=familia&ch=${channel}`);
    expect(visible()).toEqual([channel]);
  });

  it('?call=1 (boda) muestra además la videollamada', () => {
    revealNextSteps(document, '?mock=1&b=1&s=boda&call=1&ch=whatsapp');
    expect(visible()).toEqual(['whatsapp', 'connectionCall']);
  });

  it('sin parámetros no muestra nada', () => {
    revealNextSteps(document, '');
    expect(visible()).toEqual([]);
  });

  it.each(['sms', 'WhatsApp', '"]', '"] , #connectionCall, [x="'])('ignora un canal desconocido o manipulado (%j) sin romper', (ch) => {
    expect(() => revealNextSteps(document, `?ch=${encodeURIComponent(ch)}`)).not.toThrow();
    expect(visible()).toEqual([]);
  });

  it('call distinto de 1 no muestra la videollamada', () => {
    revealNextSteps(document, '?call=true');
    expect(visible()).toEqual([]);
  });
});
