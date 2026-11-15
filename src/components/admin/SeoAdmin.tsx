// /admin/seo: todas las páginas del sitio como salen en Google, con nota, avisos y enlace para editarlas.
// Los datos vienen de /api/admin/seo (src/lib/seo/report.ts), calculados igual que el <head> de la web.
import { useEffect, useMemo, useState } from 'react';
import { LANGS, LANG_META, type Lang } from '../../i18n';
import type { SeoPageReport, SeoReport } from '../../lib/seo/report';
import { SITE_URL } from '../../lib/seo/urls';
import { CheckList, GooglePreview, ScoreBadge, type Device } from '../seo/GooglePreview';
import { livePages, summarize, visiblePages, type SeoFilter } from './seo-summary';
import { AdminLogin, useAdminSession } from './useAdminSession';

const langName = (l: Lang) => LANG_META[l].name;
const FILTERS: { id: SeoFilter; label: string }[] = [
  { id: 'issues', label: 'Por mejorar' },
  { id: 'all', label: 'Todas' },
  { id: 'page', label: 'Páginas' },
  { id: 'city', label: 'Ciudades' },
  { id: 'album', label: 'Álbumes' },
];

const TOOLS = [
  { href: 'https://search.google.com/search-console', label: 'Google Search Console', text: 'Qué búsquedas te traen visitas, en qué posición sales y errores de Google.' },
  { href: `${SITE_URL}/sitemap.xml`, label: 'Sitemap', text: 'La lista de páginas y fotos que se le da a Google. Se actualiza sola.' },
  { href: `https://pagespeed.web.dev/analysis?url=${encodeURIComponent(`${SITE_URL}/es/`)}`, label: 'Velocidad (PageSpeed)', text: 'Google premia las webs rápidas, sobre todo en el móvil.' },
  { href: 'https://business.google.com/', label: 'Perfil de Google Business', text: 'La ficha del mapa: mismo nombre, teléfono y web que en Keystatic → Ajustes.' },
];

export default function SeoAdmin() {
  const session = useAdminSession();
  const { status, msg, flash, api } = session;
  const [report, setReport] = useState<SeoReport | null>(null);
  const [lang, setLang] = useState<Lang>('es');
  const [filter, setFilter] = useState<SeoFilter>('issues');
  const [device, setDevice] = useState<Device>('desktop');
  const [loading, setLoading] = useState(false);

  const load = () => {
    setLoading(true);
    api<SeoReport>('/api/admin/seo').then(setReport).catch((e: Error) => flash('err', e.message)).finally(() => setLoading(false));
  };
  useEffect(() => { if (status?.authed) load(); }, [status?.authed]);

  const pages = report?.pages ?? [];
  const liveCount = useMemo(() => livePages(pages).length, [report]);
  const summary = useMemo(() => summarize(pages, lang), [report, lang]);
  const shown = useMemo(() => visiblePages(pages, filter, lang), [report, filter, lang]);

  if (!status) return <div className="adm-wrap"><p className="adm-muted">Cargando…</p></div>;
  if (!status.authed) return <AdminLogin status={status} msg={msg} onLogin={session.login} subtitle="SEO: cómo sale cada página en Google." />;

  return (
    <div className="adm-wrap">
      <div className="adm-bar">
        <div><span className="adm-badge">SEO y Google</span></div>
        <div className="adm-bar-actions">
          {loading && <span className="adm-muted">Revisando…</span>}
          <a className="adm-link" href="/admin">Álbumes</a>
          <a className="adm-link" href="/keystatic" target="_blank" rel="noopener">Textos y páginas</a>
          <a className="adm-link" href="/es/" target="_blank" rel="noopener">Ver la web</a>
          <button className="adm-link" onClick={session.logout}>Salir</button>
        </div>
      </div>

      <div className="adm-head">
        <h1 className="adm-title">Cómo te ve Google</h1>
        <button className="btn btn-secondary adm-small" onClick={load} disabled={loading}>Volver a revisar</button>
      </div>
      {msg && <p className={`adm-msg adm-msg--${msg.kind}`}>{msg.text}</p>}
      <p className="adm-muted adm-hint">
        Cada tarjeta es una página tal como aparece en los resultados de Google. Lo que más cuenta: <b>un título distinto en cada página
        con el servicio y el lugar</b> («Fotógrafa de bodas en Marbella») y una descripción que invite a hacer clic.
        Los textos de Keystatic aparecen aquí cuando la web se ha vuelto a publicar (1–2 min después de guardar); los de álbumes, al momento.
      </p>

      <section className="seo-summary">
        <div className="seo-total">
          <ScoreBadge score={summary.score} />
          <div>
            <b>Nota media · {langName(lang)}</b>
            <span className="adm-muted">{liveCount} páginas en Google · {summary.perfect} perfectas · {summary.errors} con errores · {summary.warns} con avisos</span>
          </div>
        </div>
        <div className="seo-langs" role="tablist">
          {LANGS.map((l) => (
            <button key={l} role="tab" aria-selected={l === lang} className={`adm-langtab${l === lang ? ' is-on' : ''}`} onClick={() => setLang(l)}>
              {langName(l)} · {summary.byLang[l]}
            </button>
          ))}
        </div>
      </section>

      <div className="seo-toolbar">
        <div className="seo-filters">
          {FILTERS.map((f) => (
            <button key={f.id} className={`adm-langtab${filter === f.id ? ' is-on' : ''}`} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
        <div className="seo-filters">
          {(['desktop', 'mobile'] as const).map((d) => (
            <button key={d} className={`adm-langtab${device === d ? ' is-on' : ''}`} onClick={() => setDevice(d)}>{d === 'desktop' ? 'Ordenador' : 'Móvil'}</button>
          ))}
        </div>
      </div>

      {report && shown.length === 0 && <p className="adm-msg adm-msg--ok">Nada que mejorar en {langName(lang)}. ¡Muy bien!</p>}
      <ul className="seo-list">
        {shown.map((p) => <SeoRow key={p.key} page={p} lang={lang} device={device} />)}
      </ul>

      <section className="adm-card seo-tools">
        <h2 className="adm-h2">Herramientas de Google</h2>
        <ul>
          {TOOLS.map((t) => (
            <li key={t.href}><a href={t.href} target="_blank" rel="noopener">{t.label} ↗</a><span className="adm-muted">{t.text}</span></li>
          ))}
        </ul>
        <p className="adm-muted">El código de verificación de Search Console y el texto de «Reservar» están en Keystatic → <b>SEO y Google</b>.</p>
      </section>
    </div>
  );
}

function SeoRow({ page, lang, device }: { page: SeoPageReport; lang: Lang; device: Device }) {
  const r = page.langs[lang];
  const [open, setOpen] = useState(false);
  return (
    <li className={`seo-row${page.draft ? ' is-draft' : ''}`}>
      <div className="seo-row-head">
        <ScoreBadge score={r.score} />
        <b>{page.label}</b>
        {page.draft && <span className="adm-badge">Borrador · no está en Google</span>}
        <span className="seo-row-actions">
          <a className="adm-link" href={page.editUrl} target={page.editIn === 'keystatic' ? '_blank' : undefined} rel="noopener">
            Editar {page.editIn === 'keystatic' ? 'en Keystatic' : 'álbum'}
          </a>
          {!page.draft && <a className="adm-link" href={r.url} target="_blank" rel="noopener">Ver página</a>}
          {!page.draft && <a className="adm-link" href={`https://search.google.com/test/rich-results?url=${encodeURIComponent(r.url)}`} target="_blank" rel="noopener">Probar en Google</a>}
        </span>
      </div>
      <div className="seo-row-body">
        <GooglePreview title={r.title} description={r.description} url={r.url} device={device} image={page.image} />
        <div>
          <CheckList checks={r.checks} compact={!open} />
          <button className="adm-link seo-more" onClick={() => setOpen(!open)}>{open ? 'Ver menos' : 'Ver todas las comprobaciones'}</button>
        </div>
      </div>
    </li>
  );
}
