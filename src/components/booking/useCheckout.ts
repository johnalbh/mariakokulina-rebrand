// Estado común a los dos flujos de reserva: datos del cliente, validación en su idioma, POST /api/checkout
// con redirección al pago (useCheckout) y respuestas del cuestionario (useAnswers).
import { useEffect, useState } from 'react';
import { requestCheckout } from '../../lib/booking/checkoutClient';
import { contactProblem, DEFAULT_CHANNEL } from '../../lib/booking/contact';
import { localized } from '../../lib/booking/i18n';
import type { ClientInput, Lang, QuestionnaireAnswers } from '../../lib/booking/types';
import { FORM_COPY } from './copy';

const emptyClient = (language: Lang): ClientInput => ({
  name: '',
  email: '',
  phone_whatsapp: '',
  telegram: '',
  channel: DEFAULT_CHANNEL,
  language,
});

export function useCheckout(lang: Lang) {
  const copy = localized(FORM_COPY, lang);
  const [client, setClient] = useState(() => emptyClient(lang));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Si el cliente vuelve de Stripe con «Atrás», el navegador puede restaurar la página tal cual estaba
  // (bfcache), con el botón bloqueado en «Procesando…»: se desbloquea al mostrarse de nuevo.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(false);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  const updateClient = (patch: Partial<ClientInput>) => setClient((current) => ({ ...current, ...patch }));
  const clearError = () => setError('');

  async function submit(sessionSlug: string, answers: QuestionnaireAnswers) {
    const problem = contactProblem(client);
    if (problem) {
      setError(copy[problem]);
      return;
    }
    setError('');
    setBusy(true);
    try {
      window.location.assign(await requestCheckout({ sessionSlug, lang, client, answers }));
    } catch (e) {
      // El detalle técnico (en inglés) va a la consola; el cliente ve un mensaje en su idioma.
      console.error(e);
      setError(copy.failed);
      setBusy(false);
    }
  }

  return { copy, client, updateClient, busy, error, clearError, submit };
}

/** Respuestas del cuestionario y un setter por pregunta: `answer('people')(valor)`. */
export function useAnswers() {
  const [answers, setAnswers] = useState<QuestionnaireAnswers>({});
  const answer = (key: keyof QuestionnaireAnswers) => (value: string) => setAnswers((current) => ({ ...current, [key]: value }));
  return [answers, answer] as const;
}
