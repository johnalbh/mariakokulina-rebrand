import { useState } from 'react';
import type { Lang, Channel, ClientInput, SessionType } from '../../lib/booking/types';

interface WDict {
  lede: string; reserveCta: string; reserveSub: string; talkCta: string; talkSub: string; or: string;
  back: string; date: string; location: string; style: string; priorities: string; budget: string;
  name: string; email: string; phone: string; channelQ: string; whatsapp: string; web: string; telegram: string; tgUser: string;
  reserveTitle: string; talkTitle: string; deposit: string; from: string;
  schedule: string; processing: string; required: string; talkNote: string; pay: (a: number) => string;
}

const W: Record<Lang, WDict> = {
  es: { lede: 'Tu boda en la Costa del Sol, en el idioma de tus emociones.', reserveCta: 'Reservar mi fecha', reserveSub: 'Asegura tu fecha con la señal', talkCta: 'Prefiero que hablemos antes', talkSub: 'Agenda una videollamada conmigo', or: 'o', back: '← Atrás', date: 'Fecha de la boda', location: 'Lugar / venue', style: 'Estilo que buscáis', priorities: '¿Qué es lo que más os importa?', budget: 'Presupuesto orientativo', name: 'Nombre', email: 'Email', phone: 'WhatsApp', channelQ: '¿Cómo quieres que te confirme?', whatsapp: 'WhatsApp', web: 'Email / web', telegram: 'Telegram', tgUser: 'Tu usuario de Telegram', reserveTitle: 'Reserva tu fecha de boda', talkTitle: 'Hablemos de vuestra boda', deposit: 'Señal de reserva', from: 'Colecciones desde', schedule: 'Agendar videollamada →', processing: 'Procesando…', required: 'Completa nombre, email y WhatsApp.', talkNote: 'Tras la llamada te envío una propuesta personalizada con tu contrato y el enlace de pago.', pay: (a) => `Pagar señal · €${a}` },
  en: { lede: 'Your wedding on the Costa del Sol, in the language of your emotions.', reserveCta: 'Reserve my date', reserveSub: 'Secure your date with the retainer', talkCta: "I'd rather talk first", talkSub: 'Book a video call with me', or: 'or', back: '← Back', date: 'Wedding date', location: 'Venue / place', style: 'Style you want', priorities: 'What matters most to you?', budget: 'Approximate budget', name: 'Name', email: 'Email', phone: 'WhatsApp', channelQ: 'How should I confirm?', whatsapp: 'WhatsApp', web: 'Email / web', telegram: 'Telegram', tgUser: 'Your Telegram username', reserveTitle: 'Reserve your wedding date', talkTitle: "Let's talk about your wedding", deposit: 'Booking retainer', from: 'Collections from', schedule: 'Schedule video call →', processing: 'Processing…', required: 'Please fill name, email and WhatsApp.', talkNote: 'After the call I send you a tailored proposal with your contract and the payment link.', pay: (a) => `Pay retainer · €${a}` },
  ru: { lede: 'Ваша свадьба на Коста-дель-Соль — на языке ваших эмоций.', reserveCta: 'Забронировать дату', reserveSub: 'Закрепите дату предоплатой', talkCta: 'Сначала хочу поговорить', talkSub: 'Запишитесь на видеозвонок', or: 'или', back: '← Назад', date: 'Дата свадьбы', location: 'Место / венью', style: 'Желаемый стиль', priorities: 'Что для вас важнее всего?', budget: 'Ориентировочный бюджет', name: 'Имя', email: 'Email', phone: 'WhatsApp', channelQ: 'Как прислать подтверждение?', whatsapp: 'WhatsApp', web: 'Email / сайт', telegram: 'Telegram', tgUser: 'Ваш ник в Telegram', reserveTitle: 'Забронируйте дату свадьбы', talkTitle: 'Поговорим о вашей свадьбе', deposit: 'Предоплата брони', from: 'Коллекции от', schedule: 'Записаться на звонок →', processing: 'Обработка…', required: 'Заполните имя, email и WhatsApp.', talkNote: 'После звонка я пришлю персональное предложение с договором и ссылкой на оплату.', pay: (a) => `Оплатить предоплату · €${a}` },
  uk: { lede: 'Ваше весілля на Коста-дель-Соль — мовою ваших емоцій.', reserveCta: 'Забронювати дату', reserveSub: 'Закріпіть дату завдатком', talkCta: 'Спершу хочу поговорити', talkSub: 'Запишіться на відеодзвінок', or: 'або', back: '← Назад', date: 'Дата весілля', location: 'Місце / венью', style: 'Бажаний стиль', priorities: 'Що для вас найважливіше?', budget: 'Орієнтовний бюджет', name: "Ім'я", email: 'Email', phone: 'WhatsApp', channelQ: 'Як надіслати підтвердження?', whatsapp: 'WhatsApp', web: 'Email / сайт', telegram: 'Telegram', tgUser: 'Ваш нік у Telegram', reserveTitle: 'Забронюйте дату весілля', talkTitle: 'Поговорімо про ваше весілля', deposit: 'Завдаток броні', from: 'Колекції від', schedule: 'Записатися на дзвінок →', processing: 'Обробка…', required: "Заповніть ім'я, email і WhatsApp.", talkNote: 'Після дзвінка надішлю персональну пропозицію з договором і посиланням на оплату.', pay: (a) => `Сплатити завдаток · €${a}` },
};

const CHANNELS: Channel[] = ['whatsapp', 'web', 'telegram'];

export default function WeddingFlow({ lang, calLink, session }: { lang: Lang; calLink: string; session: SessionType }) {
  const w = W[lang] ?? W.es;
  const [mode, setMode] = useState<'landing' | 'reserve' | 'talk'>('landing');
  const [client, setClient] = useState<ClientInput>({ name: '', email: '', phone_whatsapp: '', telegram: '', channel: 'whatsapp', language: lang });
  const [a, setA] = useState<{ date?: string; location?: string; style?: string; priorities?: string; budget?: string }>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function reserve() {
    if (!client.name.trim() || !client.email.trim() || !client.phone_whatsapp.trim()) { setErr(w.required); return; }
    setErr(''); setBusy(true);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionSlug: 'boda', lang, client, answers: a }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || 'Error');
      window.location.href = data.url;
    } catch (e) { setErr(String((e as Error).message || e)); setBusy(false); }
  }

  return (
    <div className="bk2-wrap">
      {mode === 'landing' && (
        <>
          <h1 className="bk2-h">{session.name_i18n[lang] ?? session.name_i18n.es}</h1>
          <p className="bk2-lede">{w.lede}</p>
          <button className="bk2-cta-big" onClick={() => setMode('reserve')}>
            <strong>{w.reserveCta}</strong><span>{w.reserveSub}</span>
          </button>
          <div className="bk2-or">{w.or}</div>
          <button className="bk2-cta-big bk2-cta-ghost" onClick={() => setMode('talk')}>
            <strong>{w.talkCta}</strong><span>{w.talkSub}</span>
          </button>
        </>
      )}

      {mode === 'reserve' && (
        <>
          <button className="bk2-back" onClick={() => { setMode('landing'); setErr(''); }}>{w.back}</button>
          <h1 className="bk2-h" style={{ fontSize: '1.5rem' }}>{w.reserveTitle}</h1>
          <p className="bk2-sub">{w.from} €{session.base_price}</p>
          <div className="bk2-field"><label>{w.date}</label><input type="date" value={a.date || ''} onChange={(e) => setA({ ...a, date: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.location}</label><input value={a.location || ''} onChange={(e) => setA({ ...a, location: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.style}</label><input value={a.style || ''} onChange={(e) => setA({ ...a, style: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.priorities}</label><textarea rows={2} value={a.priorities || ''} onChange={(e) => setA({ ...a, priorities: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.name}</label><input value={client.name} onChange={(e) => setClient({ ...client, name: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.email}</label><input type="email" value={client.email} onChange={(e) => setClient({ ...client, email: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.phone}</label><input value={client.phone_whatsapp} onChange={(e) => setClient({ ...client, phone_whatsapp: e.target.value })} /></div>
          <div className="bk2-field">
            <label>{w.channelQ}</label>
            <div className="bk2-ch">
              {CHANNELS.map((c) => (
                <button type="button" key={c} className={`bk2-ch-opt ${client.channel === c ? 'is-on' : ''}`} onClick={() => setClient({ ...client, channel: c })}>{w[c]}</button>
              ))}
            </div>
          </div>
          {client.channel === 'telegram' && (
            <div className="bk2-field"><label>{w.tgUser}</label><input value={client.telegram || ''} onChange={(e) => setClient({ ...client, telegram: e.target.value })} placeholder="@usuario" /></div>
          )}
          <div className="bk2-summary">
            <div className="bk2-summary-row total"><span>{w.deposit}</span><span>€{session.deposit_amount}</span></div>
          </div>
          <button className="bk2-btn" onClick={reserve} disabled={busy}>{busy ? w.processing : w.pay(session.deposit_amount)}</button>
          {err && <p className="bk2-err">{err}</p>}
        </>
      )}

      {mode === 'talk' && (
        <>
          <button className="bk2-back" onClick={() => setMode('landing')}>{w.back}</button>
          <h1 className="bk2-h" style={{ fontSize: '1.5rem' }}>{w.talkTitle}</h1>
          <div className="bk2-field"><label>{w.date}</label><input type="date" value={a.date || ''} onChange={(e) => setA({ ...a, date: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.location}</label><input value={a.location || ''} onChange={(e) => setA({ ...a, location: e.target.value })} /></div>
          <div className="bk2-field"><label>{w.budget}</label><input value={a.budget || ''} onChange={(e) => setA({ ...a, budget: e.target.value })} /></div>
          <a className="bk2-btn" style={{ display: 'block', textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }} href={calLink} target="_blank" rel="noopener">{w.schedule}</a>
          <p className="bk2-sub" style={{ marginTop: '0.9rem', textAlign: 'center' }}>{w.talkNote}</p>
        </>
      )}
    </div>
  );
}
