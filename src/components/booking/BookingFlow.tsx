// Reserva online de sesiones (/reservar): 1) elegir sesión · 2) datos + cuestionario → pago de la señal.
import { useState } from 'react';
import { localized } from '../../lib/booking/i18n';
import type { Lang, SessionType } from '../../lib/booking/types';
import { BOOKING_COPY, type BookingCopy } from './copy';
import { ChannelPicker, ContactFields, TextField } from './FormFields';
import { useAnswers, useCheckout } from './useCheckout';

interface Props {
  lang: Lang;
  sessions: SessionType[];
}

function SessionCard({ session, lang, t, onSelect }: { session: SessionType; lang: Lang; t: BookingCopy; onSelect: () => void }) {
  return (
    <button type="button" className="bk2-card" onClick={onSelect}>
      <img src={session.photo} alt="" loading="lazy" />
      <div className="bk2-card-body">
        <div className="bk2-card-name">{localized(session.name_i18n, lang)}</div>
        <div className="bk2-card-meta">
          {session.duration_min} {t.min} · {localized(session.blurb_i18n, lang)}
        </div>
        <div className="bk2-card-price">{t.from} €{session.base_price}</div>
        {session.slots_remaining != null && <span className="bk2-badge">{t.spots(session.slots_remaining)}</span>}
      </div>
    </button>
  );
}

function Summary({ session, name, t }: { session: SessionType; name: string; t: BookingCopy }) {
  return (
    <div className="bk2-summary">
      <div className="bk2-summary-row"><span>{t.session}</span><span>{name}</span></div>
      <div className="bk2-summary-row"><span>{t.deposit}</span><span>€{session.deposit_amount}</span></div>
      <div className="bk2-summary-row muted"><span>{t.rest}</span><span>€{session.base_price - session.deposit_amount}</span></div>
      <div className="bk2-summary-row total"><span>{name}</span><span>€{session.base_price}</span></div>
    </div>
  );
}

export default function BookingFlow({ lang, sessions }: Props) {
  const t = localized(BOOKING_COPY, lang);
  const { copy, client, updateClient, busy, error, clearError, submit } = useCheckout(lang);
  const [selected, setSelected] = useState<SessionType | null>(null);
  const [answers, answer] = useAnswers();

  const back = () => {
    setSelected(null);
    clearError();
  };

  return (
    <div className="bk2-wrap">
      <h1 className="bk2-h">{t.title}</h1>
      <p className="bk2-sub">{t.sub}</p>
      <div className="bk2-steps">
        <span className={`bk2-step ${!selected ? 'is-on' : ''}`} />
        <span className={`bk2-step ${selected ? 'is-on' : ''}`} />
      </div>

      {!selected ? (
        <div className="bk2-cards">
          {sessions.map((session) => (
            <SessionCard key={session.id} session={session} lang={lang} t={t} onSelect={() => setSelected(session)} />
          ))}
        </div>
      ) : (
        <>
          <button type="button" className="bk2-back" onClick={back}>{copy.back}</button>
          <h2 className="bk2-h bk2-h-step">{t.your}</h2>
          <ContactFields copy={copy} client={client} onChange={updateClient} />
          <TextField label={t.people} value={answers.people} onChange={answer('people')} />
          <TextField label={t.location} value={answers.location} onChange={answer('location')} />
          <TextField label={t.notes} value={answers.notes} onChange={answer('notes')} multiline />
          <ChannelPicker question={t.channelQ} copy={copy} client={client} onChange={updateClient} />

          <Summary session={selected} name={localized(selected.name_i18n, lang)} t={t} />

          <button type="button" className="bk2-btn" onClick={() => submit(selected.slug, answers)} disabled={busy}>
            {busy ? copy.processing : t.pay(selected.deposit_amount)}
          </button>
          {error && <p className="bk2-err">{error}</p>}
          <div className="bk2-badges"><span>🔒 {t.secure}</span><span>⚡ {t.instant}</span></div>
        </>
      )}
    </div>
  );
}
