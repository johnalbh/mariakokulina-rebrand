// Cómo se ve una página en los resultados de Google (ordenador o móvil) + la lista de comprobaciones.
// Autónomo (estilos propios con prefijo gp-): se usa en /keystatic, /admin y /admin/seo.
import { useEffect, useState } from 'react';
import { breadcrumbUrl, scoreTone, type Check, type Level } from '../../lib/seo/snippet';
import { SITE_NAME } from '../../lib/seo/urls';

export type Device = 'desktop' | 'mobile';

interface PreviewProps {
  title: string;
  description: string;
  url: string;
  device?: Device;
  /** Miniatura que Google suele enseñar a la derecha en móvil. */
  image?: string;
}

export function GooglePreview({ title, description, url, device = 'desktop', image }: PreviewProps) {
  return (
    <div className={`gp gp--${device}`} aria-label="Vista previa en Google">
      <GpStyles />
      <div className="gp-main">
        <div className="gp-site">
          <span className="gp-fav"><img src="/favicon.svg" alt="" width={18} height={18} /></span>
          <span className="gp-site-text">
            <span className="gp-name">{SITE_NAME}</span>
            <span className="gp-url">{breadcrumbUrl(url)} <span aria-hidden>⋮</span></span>
          </span>
        </div>
        <div className={`gp-title${title ? '' : ' is-empty'}`}>{title || 'Sin título: Google usará otro texto de la página'}</div>
        <div className={`gp-desc${description ? '' : ' is-empty'}`}>{description || 'Sin descripción: Google mostrará un trozo cualquiera de la página.'}</div>
      </div>
      {device === 'mobile' && image && <img className="gp-thumb" src={image} alt="" />}
    </div>
  );
}

const ICON: Record<Level, string> = { error: '✕', warn: '!', tip: '→', info: 'i', ok: '✓' };

export function CheckList({ checks, compact = false }: { checks: Check[]; compact?: boolean }) {
  const list = compact ? checks.filter((c) => c.level !== 'ok') : checks;
  if (!list.length) return compact ? <p className="gp-allgood"><GpStyles />✓ Todo en orden</p> : null;
  return (
    <ul className="gp-checks">
      <GpStyles />
      {list.map((c, i) => (
        <li key={i} className={`gp-check gp-check--${c.level}`}><span aria-hidden>{ICON[c.level]}</span>{c.text}</li>
      ))}
    </ul>
  );
}

/** Nota 0–100 con color. */
export function ScoreBadge({ score }: { score: number }) {
  return <span className={`gp-score gp-score--${scoreTone(score)}`} title="Nota SEO del título y la descripción"><GpStyles />{score}</span>;
}

/** Fuente con la que Google pinta los títulos (y con la que se mide su ancho). */
const GOOGLE_TITLE_FONT = '20px Arial, sans-serif';

/** Ancho del título en px con la fuente de Google (20 px Arial). null fuera del navegador. */
export function useTitleWidth(title: string): number | null {
  const [px, setPx] = useState<number | null>(null);
  useEffect(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    if (!ctx) return;
    ctx.font = GOOGLE_TITLE_FONT;
    setPx(Math.round(ctx.measureText(title).width));
  }, [title]);
  return px;
}

// Una sola hoja de estilos aunque haya muchas vistas previas en la página.
let injected = false;
function GpStyles() {
  useEffect(() => {
    if (injected || document.getElementById('gp-styles')) return;
    injected = true;
    const el = document.createElement('style');
    el.id = 'gp-styles';
    el.textContent = CSS;
    document.head.appendChild(el);
  }, []);
  return null;
}

const CSS = `
.gp { box-sizing: border-box; display: flex; gap: 14px; align-items: flex-start; background: #fff; color: #202124; font-family: Arial, Helvetica, sans-serif; text-align: left; border: 1px solid #e3e3e3; border-radius: 8px; padding: 16px 18px; }
.gp *, .gp *::before, .gp *::after { box-sizing: border-box; }
.gp--desktop { max-width: 652px; }
.gp--mobile { max-width: 390px; border-radius: 16px; box-shadow: 0 1px 6px rgba(32,33,36,.18); border-color: transparent; }
.gp-main { min-width: 0; flex: 1; }
.gp-site { display: flex; align-items: center; gap: 10px; margin-bottom: 6px; }
.gp-fav { flex: none; display: grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: #f1f3f4; border: 1px solid #ecedef; }
.gp-site-text { display: flex; flex-direction: column; min-width: 0; line-height: 18px; }
.gp-name { font-size: 14px; color: #202124; }
.gp-url { font-size: 12px; color: #4d5156; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gp-title { font-size: 20px; line-height: 26px; color: #1a0dab; margin: 0 0 4px; overflow: hidden; }
.gp--desktop .gp-title { white-space: nowrap; text-overflow: ellipsis; max-width: 600px; }
.gp--mobile .gp-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
.gp-desc { font-size: 14px; line-height: 22px; color: #4d5156; overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow-wrap: anywhere; }
.gp--mobile .gp-desc { -webkit-line-clamp: 3; }
.gp--desktop .gp-desc { max-width: 600px; }
.gp-title.is-empty, .gp-desc.is-empty { color: #b3261e; font-style: italic; }
.gp-thumb { flex: none; width: 92px; height: 92px; object-fit: cover; border-radius: 8px; margin-top: 34px; }
.gp-checks { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 6px; font-family: inherit; }
.gp-check { display: flex; gap: 8px; align-items: baseline; font-size: 13px; line-height: 1.45; color: #3c3c3c; }
.gp-check > span { flex: none; display: inline-grid; place-items: center; width: 18px; height: 18px; border-radius: 50%; font-size: 11px; font-weight: 700; color: #fff; transform: translateY(3px); }
.gp-check--ok > span { background: #2e7d4f; }
.gp-check--warn > span { background: #c47a12; }
.gp-check--error > span { background: #b3261e; }
.gp-check--tip > span { background: #8a8a8a; }
.gp-check--info > span { background: #5f6b7a; font-style: italic; font-family: Georgia, serif; }
.gp-allgood { margin: 8px 0 0; font-size: 13px; color: #2e7d4f; }
.gp-score { display: inline-grid; place-items: center; min-width: 2.6em; height: 2.6em; padding: 0 .3em; border-radius: 999px; font: 700 13px/1 Arial, sans-serif; color: #fff; }
.gp-score--good { background: #2e7d4f; }
.gp-score--fair { background: #c47a12; }
.gp-score--poor { background: #b3261e; }
`;
