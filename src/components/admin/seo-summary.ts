// Cálculos de /admin/seo sin interfaz: nota media, recuentos y qué páginas se muestran con cada filtro.
import { LANGS, type Lang } from '../../i18n';
import type { SeoLangReport, SeoPageReport } from '../../lib/seo/report';

export type SeoFilter = 'issues' | 'all' | 'page' | 'city' | 'album';

export const average = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0);

const hasLevel = (r: SeoLangReport, ...levels: string[]) => r.checks.some((c) => levels.includes(c.level));

/** Páginas que Google puede ver (los álbumes en borrador no cuentan). */
export const livePages = (pages: SeoPageReport[]) => pages.filter((p) => !p.draft);

/** Resumen de las páginas publicadas en `lang`, con la nota media de cada idioma. */
export function summarize(pages: SeoPageReport[], lang: Lang) {
  const live = livePages(pages);
  const rows = live.map((p) => p.langs[lang]);
  return {
    score: average(rows.map((r) => r.score)),
    byLang: Object.fromEntries(LANGS.map((l) => [l, average(live.map((p) => p.langs[l].score))])) as Record<Lang, number>,
    errors: rows.filter((r) => hasLevel(r, 'error')).length,
    warns: rows.filter((r) => hasLevel(r, 'warn')).length,
    perfect: rows.filter((r) => r.score === 100).length,
  };
}

/** Páginas del filtro elegido: primero las publicadas y, dentro, de peor a mejor nota. */
export function visiblePages(pages: SeoPageReport[], filter: SeoFilter, lang: Lang) {
  const list = filter === 'issues'
    ? livePages(pages).filter((p) => hasLevel(p.langs[lang], 'error', 'warn'))
    : filter === 'all' ? pages : pages.filter((p) => p.kind === filter);
  return [...list].sort((a, b) => Number(Boolean(a.draft)) - Number(Boolean(b.draft)) || a.langs[lang].score - b.langs[lang].score);
}
