import { useState } from 'react';
import type { SessionType, Lang, QuestionnaireAnswers, ClientInput } from '../../lib/booking/types';

interface Dict {
  title: string; sub: string; pick: string; from: string; min: string;
  your: string; name: string; email: string; phone: string;
  people: string; location: string; notes: string;
  session: string; deposit: string; rest: string;
  secure: string; instant: string; back: string; required: string; processing: string;
  spots: (n: number) => string; pay: (a: number) => string;
}

const T: Record<Lang, Dict> = {
  es: { title: 'Reserva tu sesión', sub: 'Elige, rellena tus datos y asegura tu fecha con la señal.', pick: 'Elige tu sesión', from: 'desde', min: 'min', your: 'Tus datos', name: 'Nombre', email: 'Email', phone: 'WhatsApp', people: '¿Cuántas personas?', location: 'Ubicación deseada', notes: 'Algo que quieras contarme (opcional)', session: 'Sesión', deposit: 'Señal hoy', rest: 'Resto el día de la sesión', secure: 'Pago seguro · Stripe', instant: 'Confirmación al instante', back: '← Atrás', required: 'Completa nombre, email y WhatsApp.', processing: 'Procesando…', spots: (n) => `Quedan ${n} plazas`, pay: (a) => `Pagar señal · €${a}` },
  en: { title: 'Book your session', sub: 'Choose, add your details and secure your date with the deposit.', pick: 'Choose your session', from: 'from', min: 'min', your: 'Your details', name: 'Name', email: 'Email', phone: 'WhatsApp', people: 'How many people?', location: 'Desired location', notes: 'Anything else to share (optional)', session: 'Session', deposit: 'Deposit today', rest: 'Balance on the day', secure: 'Secure payment · Stripe', instant: 'Instant confirmation', back: '← Back', required: 'Please fill name, email and WhatsApp.', processing: 'Processing…', spots: (n) => `${n} spots left`, pay: (a) => `Pay deposit · €${a}` },
  ru: { title: 'Забронируйте съёмку', sub: 'Выберите, оставьте данные и закрепите дату предоплатой.', pick: 'Выберите съёмку', from: 'от', min: 'мин', your: 'Ваши данные', name: 'Имя', email: 'Email', phone: 'WhatsApp', people: 'Сколько человек?', location: 'Желаемая локация', notes: 'Что-то ещё (необязательно)', session: 'Съёмка', deposit: 'Предоплата сегодня', rest: 'Остаток в день съёмки', secure: 'Безопасная оплата · Stripe', instant: 'Мгновенное подтверждение', back: '← Назад', required: 'Заполните имя, email и WhatsApp.', processing: 'Обработка…', spots: (n) => `Осталось мест: ${n}`, pay: (a) => `Оплатить предоплату · €${a}` },
  uk: { title: 'Забронюйте зйомку', sub: 'Оберіть, залиште дані та закріпіть дату завдатком.', pick: 'Оберіть зйомку', from: 'від', min: 'хв', your: 'Ваші дані', name: "Ім'я", email: 'Email', phone: 'WhatsApp', people: 'Скільки людей?', location: 'Бажана локація', notes: 'Щось ще (необов’язково)', session: 'Зйомка', deposit: 'Завдаток сьогодні', rest: 'Решта в день зйомки', secure: 'Безпечна оплата · Stripe', instant: 'Миттєве підтвердження', back: '← Назад', required: "Заповніть ім'я, email і WhatsApp.", processing: 'Обробка…', spots: (n) => `Залишилось місць: ${n}`, pay: (a) => `Сплатити завдаток · €${a}` },
};

const CH: Record<Lang, { q: string; whatsapp: string; web: string; telegram: string; tgUser: string }> = {
  es: { q: '¿Cómo quieres que te confirme?', whatsapp: 'WhatsApp', web: 'Email / web', telegram: 'Telegram', tgUser: 'Tu usuario de Telegram' },
  en: { q: 'How should I confirm with you?', whatsapp: 'WhatsApp', web: 'Email / web', telegram: 'Telegram', tgUser: 'Your Telegram username' },
  ru: { q: 'Как вам прислать подтверждение?', whatsapp: 'WhatsApp', web: 'Email / сайт', telegram: 'Telegram', tgUser: 'Ваш ник в Telegram' },
  uk: { q: 'Як надіслати підтвердження?', whatsapp: 'WhatsApp', web: 'Email / сайт', telegram: 'Telegram', tgUser: 'Ваш нік у Telegram' },
};

export default function BookingFlow({ lang, sessions }: { lang: Lang; sessions: SessionType[] }) {
  const t = T[lang] ?? T.es;
  const ch = CH[lang] ?? CH.es;
  const [sel, setSel] = useState<SessionType | null>(null);
  const [client, setClient] = useState<ClientInput>({ name: '', email: '', phone_whatsapp: '', telegram: '', channel: 'whatsapp', language: lang });
  const [answers, setAnswers] = useState<QuestionnaireAnswers>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const name = (s: SessionType) => s.name_i18n[lang] ?? s.name_i18n.es;

  async function submit() {
    if (!sel) return;
    if (!client.name.trim() || !client.email.trim() || !client.phone_whatsapp.trim()) {
      setErr(t.required);
      return;
    }
    setErr('');
    setBusy(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionSlug: sel.slug, lang, client, answers }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Error');
      window.location.href = data.url;
    } catch (e) {
      setErr(String((e as Error).message || e));
      setBusy(false);
    }
  }

  return (
    <div className="bk2-wrap">
      <h1 className="bk2-h">{t.title}</h1>
      <p className="bk2-sub">{t.sub}</p>
      <div className="bk2-steps">
        <span className={`bk2-step ${!sel ? 'is-on' : ''}`} />
        <span className={`bk2-step ${sel ? 'is-on' : ''}`} />
      </div>

      {!sel ? (
        <div className="bk2-cards">
          {sessions.map((s) => (
            <button key={s.id} className="bk2-card" onClick={() => setSel(s)}>
              <img src={s.photo} alt="" loading="lazy" />
              <div className="bk2-card-body">
                <div className="bk2-card-name">{name(s)}</div>
                <div className="bk2-card-meta">
                  {s.duration_min} {t.min} · {s.blurb_i18n[lang] ?? s.blurb_i18n.es}
                </div>
                <div className="bk2-card-price">{t.from} €{s.base_price}</div>
                {s.slots_remaining != null && <span className="bk2-badge">{t.spots(s.slots_remaining)}</span>}
              </div>
            </button>
          ))}
        </div>
      ) : (
        <>
          <button className="bk2-back" onClick={() => { setSel(null); setErr(''); }}>{t.back}</button>
          <h2 className="bk2-h" style={{ fontSize: '1.3rem' }}>{t.your}</h2>
          <div className="bk2-field"><label>{t.name}</label><input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} /></div>
          <div className="bk2-field"><label>{t.email}</label><input type="email" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} /></div>
          <div className="bk2-field"><label>{t.phone}</label><input value={client.phone_whatsapp} onChange={(e) => setClient({ ...client, phone_whatsapp: e.target.value })} /></div>
          <div className="bk2-field"><label>{t.people}</label><input value={answers.people || ''} onChange={(e) => setAnswers({ ...answers, people: e.target.value })} /></div>
          <div className="bk2-field"><label>{t.location}</label><input value={answers.location || ''} onChange={(e) => setAnswers({ ...answers, location: e.target.value })} /></div>
          <div className="bk2-field"><label>{t.notes}</label><textarea rows={2} value={answers.notes || ''} onChange={(e) => setAnswers({ ...answers, notes: e.target.value })} /></div>

          <div className="bk2-field">
            <label>{ch.q}</label>
            <div className="bk2-ch">
              {(['whatsapp', 'web', 'telegram'] as const).map((c) => (
                <button type="button" key={c} className={`bk2-ch-opt ${client.channel === c ? 'is-on' : ''}`} onClick={() => setClient({ ...client, channel: c })}>
                  {ch[c]}
                </button>
              ))}
            </div>
          </div>
          {client.channel === 'telegram' && (
            <div className="bk2-field"><label>{ch.tgUser}</label><input value={client.telegram || ''} onChange={(e) => setClient({ ...client, telegram: e.target.value })} placeholder="@usuario" /></div>
          )}

          <div className="bk2-summary">
            <div className="bk2-summary-row"><span>{t.session}</span><span>{name(sel)}</span></div>
            <div className="bk2-summary-row"><span>{t.deposit}</span><span>€{sel.deposit_amount}</span></div>
            <div className="bk2-summary-row muted"><span>{t.rest}</span><span>€{sel.base_price - sel.deposit_amount}</span></div>
            <div className="bk2-summary-row total"><span>{name(sel)}</span><span>€{sel.base_price}</span></div>
          </div>

          <button className="bk2-btn" onClick={submit} disabled={busy}>{busy ? t.processing : t.pay(sel.deposit_amount)}</button>
          {err && <p className="bk2-err">{err}</p>}
          <div className="bk2-badges"><span>🔒 {t.secure}</span><span>⚡ {t.instant}</span></div>
        </>
      )}
    </div>
  );
}
