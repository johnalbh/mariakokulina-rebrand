// Reserva de boda (/bodas, sección «Reserva tu fecha»): reservar la fecha pagando la señal, o
// contar lo básico y agendar antes la videollamada de conexión (Cal.com).
// Los títulos son h3: el flujo va dentro de una sección de /bodas que ya tiene su h1 y su h2.
import { useState } from 'react';
import { callNotes, prefillCallNotes } from '../../lib/booking/calcom';
import { localized } from '../../lib/booking/i18n';
import type { Lang, SessionType } from '../../lib/booking/types';
import { WEDDING_COPY } from './copy';
import { ChannelPicker, ContactFields, TextField } from './FormFields';
import { useAnswers, useCheckout } from './useCheckout';

interface Props {
  lang: Lang;
  calLink: string;
  session: SessionType;
}

type Mode = 'landing' | 'reserve' | 'talk';

export default function WeddingFlow({ lang, calLink, session }: Props) {
  const w = localized(WEDDING_COPY, lang);
  const { copy, client, updateClient, busy, error, clearError, submit } = useCheckout(lang);
  const [mode, setMode] = useState<Mode>('landing');
  const [answers, answer] = useAnswers();
  // Lo que cuentan antes de la llamada viaja a Cal.com como notas de la cita (si no, se perdería).
  const notes = callNotes([
    [w.date, answers.date],
    [w.location, answers.location],
    [w.budget, answers.budget],
  ]);

  const backToLanding = () => {
    setMode('landing');
    clearError();
  };

  const backButton = <button type="button" className="bk2-back" onClick={backToLanding}>{copy.back}</button>;
  const dateField = <TextField label={w.date} type="date" value={answers.date} onChange={answer('date')} />;
  const locationField = <TextField label={w.location} value={answers.location} onChange={answer('location')} />;

  return (
    <div className="bk2-wrap">
      {mode === 'landing' && (
        <>
          <h3 className="bk2-h">{localized(session.name_i18n, lang)}</h3>
          <p className="bk2-lede">{w.lede}</p>
          <button type="button" className="bk2-cta-big" onClick={() => setMode('reserve')}>
            <strong>{w.reserveCta}</strong><span>{w.reserveSub}</span>
          </button>
          <div className="bk2-or">{w.or}</div>
          <button type="button" className="bk2-cta-big bk2-cta-ghost" onClick={() => setMode('talk')}>
            <strong>{w.talkCta}</strong><span>{w.talkSub}</span>
          </button>
        </>
      )}

      {mode === 'reserve' && (
        <>
          {backButton}
          <h3 className="bk2-h bk2-h-mode">{w.reserveTitle}</h3>
          <p className="bk2-sub">{w.from} €{session.base_price}</p>
          {dateField}
          {locationField}
          <TextField label={w.style} value={answers.style} onChange={answer('style')} />
          <TextField label={w.priorities} value={answers.priorities} onChange={answer('priorities')} multiline />
          <ContactFields copy={copy} client={client} onChange={updateClient} />
          <ChannelPicker question={w.channelQ} copy={copy} client={client} onChange={updateClient} />
          <div className="bk2-summary">
            <div className="bk2-summary-row total"><span>{w.deposit}</span><span>€{session.deposit_amount}</span></div>
          </div>
          <button type="button" className="bk2-btn" onClick={() => submit(session.slug, answers)} disabled={busy}>
            {busy ? copy.processing : w.pay(session.deposit_amount)}
          </button>
          {error && <p className="bk2-err">{error}</p>}
        </>
      )}

      {mode === 'talk' && (
        <>
          {backButton}
          <h3 className="bk2-h bk2-h-mode">{w.talkTitle}</h3>
          {dateField}
          {locationField}
          <TextField label={w.budget} value={answers.budget} onChange={answer('budget')} />
          <a className="bk2-btn bk2-btn-link" href={prefillCallNotes(calLink, notes)} target="_blank" rel="noopener">
            {w.schedule}
          </a>
          <p className="bk2-sub bk2-talk-note">{w.talkNote}</p>
        </>
      )}
    </div>
  );
}
