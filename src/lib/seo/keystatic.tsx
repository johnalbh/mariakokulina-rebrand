// Campo de Keystatic «Cómo sale en Google»: título + descripción en ES · EN · UK con la vista
// previa del resultado de Google en vivo. Se guarda igual que los campos de texto traducidos:
//   google: { title: { es, en, uk }, description: { es, en, uk } }
import type { BasicFormField, FormFieldStoredValue } from '@keystatic/core';
import SnippetEditor from '../../components/seo/SnippetEditor';
import type { Lang } from '../../i18n';
import { LANGS } from '../../i18n';
import type { Fallback, Keyword, SnippetText } from './snippet';
import { pageUrl } from './urls';

type LangText = Record<Lang, string>;
export interface GoogleSnippet { title: LangText; description: LangText }

const emptyText = (): LangText => Object.fromEntries(LANGS.map((l) => [l, ''])) as LangText;

const readText = (v: unknown): LangText => {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(LANGS.map((l) => [l, typeof o[l] === 'string' ? (o[l] as string) : ''])) as LangText;
};

const parse = (v: FormFieldStoredValue): GoogleSnippet => {
  const o = (v && typeof v === 'object' && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  return { title: readText(o.title), description: readText(o.description) };
};

export interface GoogleSnippetOptions {
  label?: string;
  /** Ruta de la página tras /<lang>/ ('' = inicio). En colecciones, `{slug}` se cambia por el de la entrada abierta. */
  path: string;
  fallback: Fallback;
  auto?(lang: Lang): SnippetText;
  focus?(lang: Lang): (Keyword | null)[];
  hint?: string;
}

export function googleSnippet(opts: GoogleSnippetOptions): BasicFormField<GoogleSnippet> {
  const label = opts.label ?? 'Cómo sale en Google';
  return {
    kind: 'form',
    label,
    Input({ value, onChange }) {
      // En una colección, el slug de la entrada está en la URL de Keystatic: …/item/<slug>
      const slug = typeof location === 'undefined' ? '' : decodeURIComponent(location.pathname.match(/\/item\/([^/]+)/)?.[1] ?? '');
      const path = opts.path.replace('{slug}', slug || '…');
      return (
        <div style={{ display: 'grid', gap: 8, fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{label}</span>
          <SnippetEditor
            value={value}
            onChange={(v) => onChange({ title: { ...value.title, ...v.title }, description: { ...value.description, ...v.description } })}
            url={(lang) => pageUrl(lang, path)}
            fallback={opts.fallback}
            auto={opts.auto}
            focus={opts.focus}
            hint={opts.hint}
          />
        </div>
      );
    },
    defaultValue: () => ({ title: emptyText(), description: emptyText() }),
    parse,
    serialize: (value) => ({ value: { title: { ...value.title }, description: { ...value.description } } }),
    validate: (value) => value,
    reader: { parse },
  };
}
