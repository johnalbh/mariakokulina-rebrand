// Editor del título y la descripción para Google en ES · EN · UK, con la vista previa en vivo
// y las comprobaciones. Lo usan el campo de Keystatic (src/lib/seo/keystatic.tsx) y el editor de álbumes.
import { useId, useState } from 'react';
import { LANGS, type Lang } from '../../i18n';
import {
  LIMITS, checkSnippet, resolveSnippet, snippetScore,
  type Check, type Fallback, type Keyword, type SnippetText, type SnippetValue,
} from '../../lib/seo/snippet';
import { CheckList, GooglePreview, ScoreBadge, useTitleWidth, type Device } from './GooglePreview';

const LANG_LABEL: Record<Lang, string> = { es: 'Español', en: 'English', uk: 'Українська' };

export interface SnippetEditorProps {
  value: SnippetValue | null | undefined;
  onChange(value: SnippetValue): void;
  /** URL pública de la página en cada idioma (se pinta como la ruta en Google). */
  url(lang: Lang): string;
  fallback: Fallback;
  /** Texto automático por idioma (fallback 'auto'). */
  auto?(lang: Lang): SnippetText;
  focus?(lang: Lang): (Keyword | null)[];
  /** Avisos extra que no dependen del título/descripción (p. ej. álbum sin lugar). */
  extraChecks?(lang: Lang): Check[];
  image?: string;
  /** Idioma controlado desde fuera (p. ej. las pestañas del editor de álbumes). */
  lang?: Lang;
  onLang?(lang: Lang): void;
  /** Texto de ayuda bajo el título del bloque. */
  hint?: string;
}

export default function SnippetEditor(props: SnippetEditorProps) {
  const { value, onChange, url, fallback, auto, focus, extraChecks, image, hint } = props;
  const [ownLang, setOwnLang] = useState<Lang>('es');
  const lang = props.lang ?? ownLang;
  const setLang = props.onLang ?? setOwnLang;
  const [device, setDevice] = useState<Device>('desktop');
  const id = useId();

  const resolvedFor = (l: Lang) => resolveSnippet(value, l, fallback, auto?.(l));
  const r = resolvedFor(lang);
  const titlePx = useTitleWidth(r.title);
  const checks = [...checkSnippet(r, { focus: focus?.(lang), titlePx: titlePx ?? undefined }), ...(extraChecks?.(lang) ?? [])];
  const score = snippetScore(checks);

  const set = (field: 'title' | 'description', text: string) =>
    onChange({ ...value, [field]: { ...(value?.[field] ?? {}), [lang]: text } });

  // Lo que se ve si el campo queda vacío (texto español o automático).
  const placeholderFor = (field: 'title' | 'description') => {
    if (lang !== 'es' || fallback === 'auto') {
      const base = resolveSnippet({ ...value, [field]: { ...(value?.[field] ?? {}), [lang]: '' } }, lang, fallback, auto?.(lang));
      if (base[field]) return `${fallback === 'auto' ? 'Automático' : 'Vacío = español'}: ${base[field]}`;
    }
    return field === 'title' ? 'Servicio + lugar | Maria Kokulina' : 'Qué ofreces, dónde y por qué tú. 120–160 caracteres.';
  };

  const own = (field: 'title' | 'description') => value?.[field]?.[lang] ?? '';

  return (
    <div className="se">
      <style>{CSS}</style>
      {hint && <p className="se-hint">{hint}</p>}

      <div className="se-tabs" role="tablist">
        {LANGS.map((l) => {
          const s = snippetScore([...checkSnippet(resolvedFor(l), { focus: focus?.(l) }), ...(extraChecks?.(l) ?? [])]);
          return (
            <button key={l} type="button" role="tab" aria-selected={l === lang} className={`se-tab${l === lang ? ' is-on' : ''}`} onClick={() => setLang(l)}>
              <span className={`se-dot se-dot--${s >= 85 ? 'good' : s >= 60 ? 'fair' : 'poor'}`} />{LANG_LABEL[l]}
            </button>
          );
        })}
      </div>

      <label className="se-field" htmlFor={`${id}-t`}>
        <span className="se-label">Título en Google <Meter n={r.title.length} min={LIMITS.title.min} max={LIMITS.title.max} px={titlePx} /></span>
        <input id={`${id}-t`} value={own('title')} placeholder={placeholderFor('title')} onChange={(e) => set('title', e.target.value)} />
      </label>
      <label className="se-field" htmlFor={`${id}-d`}>
        <span className="se-label">Descripción <Meter n={r.description.length} min={LIMITS.description.min} max={LIMITS.description.max} /></span>
        <textarea id={`${id}-d`} rows={3} value={own('description')} placeholder={placeholderFor('description')} onChange={(e) => set('description', e.target.value)} />
      </label>

      <div className="se-preview-head">
        <span className="se-label">Así se verá en Google · {LANG_LABEL[lang]}</span>
        <span className="se-devices">
          {(['desktop', 'mobile'] as const).map((d) => (
            <button key={d} type="button" className={`se-device${device === d ? ' is-on' : ''}`} onClick={() => setDevice(d)}>{d === 'desktop' ? 'Ordenador' : 'Móvil'}</button>
          ))}
          <ScoreBadge score={score} />
        </span>
      </div>
      <GooglePreview title={r.title} description={r.description} url={url(lang)} device={device} image={image} />
      <CheckList checks={checks} />
    </div>
  );
}

function Meter({ n, min, max, px }: { n: number; min: number; max: number; px?: number | null }) {
  const over = n > max || (px ?? 0) > LIMITS.title.px;
  const tone = n === 0 ? 'poor' : over ? 'poor' : n < min ? 'fair' : 'good';
  return (
    <span className={`se-meter se-meter--${tone}`}>
      <span className="se-meter-bar"><span style={{ width: `${Math.min(100, (n / max) * 100)}%` }} /></span>
      {n} / {max}
    </span>
  );
}

const CSS = `
.se { display: grid; gap: 14px; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
.se-hint { margin: 0; font-size: 13px; line-height: 1.5; color: #6b6b6b; }
.se-tabs { display: flex; gap: 6px; flex-wrap: wrap; }
.se-tab, .se-device { display: inline-flex; align-items: center; gap: 6px; font: inherit; font-size: 13px; padding: 6px 12px; border: 1px solid #d9d4cc; border-radius: 999px; background: transparent; color: inherit; cursor: pointer; }
.se-tab.is-on, .se-device.is-on { background: #2a2622; border-color: #2a2622; color: #fff; }
.se-dot { width: 8px; height: 8px; border-radius: 50%; }
.se-dot--good { background: #2e7d4f; } .se-dot--fair { background: #c47a12; } .se-dot--poor { background: #b3261e; }
.se-field { display: grid; gap: 6px; }
.se-label { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: #6b6b6b; }
.se-field input, .se-field textarea { box-sizing: border-box; width: 100%; font: inherit; font-size: 15px; line-height: 1.45; padding: 9px 11px; border: 1px solid #d9d4cc; border-radius: 6px; background: #fff; color: #1d1d1d; resize: vertical; }
.se-field input:focus, .se-field textarea:focus { outline: 2px solid #a07c55; outline-offset: -1px; border-color: transparent; }
.se-field input::placeholder, .se-field textarea::placeholder { color: #9a9a9a; }
.se-meter { display: inline-flex; align-items: center; gap: 8px; font-weight: 600; letter-spacing: 0; text-transform: none; font-variant-numeric: tabular-nums; }
.se-meter-bar { width: 90px; height: 5px; border-radius: 3px; background: #ebe7e1; overflow: hidden; }
.se-meter-bar > span { display: block; height: 100%; }
.se-meter--good { color: #2e7d4f; } .se-meter--good .se-meter-bar > span { background: #2e7d4f; }
.se-meter--fair { color: #c47a12; } .se-meter--fair .se-meter-bar > span { background: #c47a12; }
.se-meter--poor { color: #b3261e; } .se-meter--poor .se-meter-bar > span { background: #b3261e; }
.se-preview-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; margin-top: 4px; }
.se-devices { display: inline-flex; align-items: center; gap: 6px; }
`;
