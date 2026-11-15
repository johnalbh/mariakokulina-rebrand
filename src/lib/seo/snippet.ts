// El «snippet» de Google de cada página: título + descripción por idioma, cómo se resuelven
// (texto propio → español o texto automático) y qué tan bien están escritos para buscar.
// Módulo puro (sin acceso a content/): lo usan las páginas, /api/admin/seo, el editor de
// Keystatic y el de álbumes, así la vista previa enseña exactamente lo que publica la web.
import type { Lang } from '../../i18n';

export type LangText = Partial<Record<Lang, string>>;
/** Lo que se guarda: título y descripción para Google en cada idioma (vacío = valor por defecto). */
export interface SnippetValue { title?: LangText; description?: LangText }
export interface SnippetText { title: string; description: string }

/**
 * Qué se muestra si un idioma está vacío:
 *  · 'es'   → el texto en español (luego inglés). Para páginas con texto propio obligatorio (inicio, bodas).
 *  · 'auto' → el texto automático de la plantilla, ya traducido (ciudades, álbumes, reservar).
 */
export type Fallback = 'es' | 'auto';
export type Source = 'own' | 'es' | 'auto' | 'empty';
export interface ResolvedSnippet extends SnippetText { titleSource: Source; descriptionSource: Source }

/** Quita la marca de énfasis *…* y los saltos de línea (para <title>, alt, JSON-LD…). */
export const plain = (s: string) => s.replace(/\*/g, '').replace(/\s*\r?\n\s*/g, ' ').trim();

const pick = (v: LangText | null | undefined, lang: Lang, fallback: Fallback, auto: string): { text: string; source: Source } => {
  const own = plain(v?.[lang] ?? '');
  if (own) return { text: own, source: 'own' };
  if (fallback === 'es') {
    const base = plain(v?.es ?? '') || plain(v?.en ?? '');
    return base ? { text: base, source: 'es' } : { text: '', source: 'empty' };
  }
  const a = plain(auto);
  return a ? { text: a, source: 'auto' } : { text: '', source: 'empty' };
};

export function resolveSnippet(v: SnippetValue | null | undefined, lang: Lang, fallback: Fallback, auto?: SnippetText): ResolvedSnippet {
  const t = pick(v?.title, lang, fallback, auto?.title ?? '');
  const d = pick(v?.description, lang, fallback, auto?.description ?? '');
  return { title: t.text, description: d.text, titleSource: t.source, descriptionSource: d.source };
}

// ── Palabras clave ───────────────────────────────────────────────────────────

/** Término que la gente busca para esa página. `match`: raíces que cuentan como presentes (sin tildes). */
export interface Keyword { label: string; match: string[] }

/** Minúsculas y sin tildes, para comparar «Málaga» con «malaga». */
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const kw = (label: string, match: string[] = [label]): Keyword => ({ label, match: match.map(norm) });

const AREA = kw('Málaga / Marbella', ['malag', 'marbell', 'costa del sol', 'малаг', 'малаз', 'марбел', 'коста-дель-соль']);

/** Lo que debería aparecer en el título o la descripción de cada página fija. */
export const FOCUS: Record<'home' | 'weddings' | 'booking', Record<Lang, Keyword[]>> = {
  home: { es: [kw('fotógrafa'), AREA], en: [kw('photographer'), AREA], uk: [kw('фотограф'), AREA] },
  weddings: { es: [kw('boda'), AREA], en: [kw('wedding'), AREA], uk: [kw('весілля', ['весіл']), AREA] },
  booking: { es: [kw('sesión', ['sesion']), AREA], en: [kw('session'), AREA], uk: [kw('фотосесія', ['фотосесі', 'зйомк']), AREA] },
};

/** Palabra clave de una ciudad: su nombre y, en ucraniano, la forma de «у Малазі». */
export const cityKeyword = (name: string, inCity: string) => {
  const local = inCity.trim().split(/\s+/).slice(1).join(' ');
  return kw(local && local !== name ? local : name, [name, local.slice(0, -1)].filter((x) => x.length > 2));
};

/** Palabra clave de un álbum: el lugar (cualquier parte de «Finca X, Marbella»). */
export const placeKeyword = (place: string) => {
  const parts = place.split(',').map((x) => x.trim()).filter((x) => x.length > 2);
  return parts.length ? kw(place.trim(), parts) : null;
};

// ── Comprobaciones ───────────────────────────────────────────────────────────

/** Google corta el título hacia los 600 px (≈ 55–60 caracteres) y la descripción hacia los 155–160. */
export const LIMITS = { title: { min: 30, max: 60, px: 600 }, description: { min: 70, max: 160 } } as const;

export type Level = 'error' | 'warn' | 'tip' | 'info' | 'ok';
export interface Check { level: Level; text: string }

const has = (text: string, k: Keyword) => { const n = norm(text); return k.match.some((m) => n.includes(m)); };

/** El nombre de Maria en el título, en alfabeto latino o cirílico. */
const BRAND_IN_TITLE = /kokulin|кокулін/i;

function titleChecks(title: string, titlePx = 0): Check[] {
  const n = title.length;
  const out: Check[] = [];
  if (!n) out.push({ level: 'error', text: 'Falta el título: Google inventará uno a partir de la página.' });
  else if (n > LIMITS.title.max || titlePx > LIMITS.title.px)
    out.push({ level: 'warn', text: `Título largo (${n} caracteres): Google lo cortará con «…». Mejor 50–60.` });
  else if (n < LIMITS.title.min) out.push({ level: 'warn', text: `Título corto (${n} caracteres): aprovecha hasta 60 con el servicio y el lugar.` });
  else out.push({ level: 'ok', text: `Título de buena longitud (${n} caracteres).` });

  if (n && !BRAND_IN_TITLE.test(title)) out.push({ level: 'tip', text: 'Termina el título con «| Maria Kokulina»: ayuda a que te reconozcan y te busquen por nombre.' });
  return out;
}

function descriptionChecks(description: string): Check[] {
  const n = description.length;
  if (!n) return [{ level: 'error', text: 'Falta la descripción: Google mostrará un trozo cualquiera de la página.' }];
  if (n > LIMITS.description.max) return [{ level: 'warn', text: `Descripción larga (${n} caracteres): se cortará hacia el carácter 160.` }];
  if (n < LIMITS.description.min) return [{ level: 'warn', text: `Descripción corta (${n} caracteres): cuenta qué ofreces, dónde y por qué tú (120–160).` }];
  return [{ level: 'ok', text: `Descripción de buena longitud (${n} caracteres).` }];
}

function keywordChecks(r: SnippetText, focus: (Keyword | null)[]): Check[] {
  if (!r.title && !r.description) return [];
  return focus.filter((k): k is Keyword => k !== null).map((k): Check => {
    if (has(r.title, k)) return { level: 'ok', text: `El título incluye «${k.label}».` };
    if (has(r.description, k)) return { level: 'tip', text: `«${k.label}» está en la descripción; si cabe, ponlo también en el título (pesa más).` };
    return { level: 'warn', text: `No aparece «${k.label}»: es lo que la gente escribe en Google para encontrar esta página.` };
  });
}

function sourceChecks(r: ResolvedSnippet): Check[] {
  const out: Check[] = [];
  if (r.titleSource === 'es' || r.descriptionSource === 'es')
    out.push({ level: 'warn', text: 'Sin traducir: en este idioma Google verá el texto en español.' });
  if (r.titleSource === 'auto' || r.descriptionSource === 'auto')
    out.push({ level: 'info', text: 'Se usa el texto automático. Puedes escribir uno propio para afinarlo.' });
  return out;
}

/**
 * Revisa un snippet ya resuelto. Mensajes para Maria (en español, sin jerga).
 * `titlePx`: ancho real del título a 20 px Arial (solo en el navegador; si no, se usan los caracteres).
 */
export function checkSnippet(r: ResolvedSnippet, opts: { focus?: (Keyword | null)[]; titlePx?: number } = {}): Check[] {
  return [
    ...titleChecks(r.title, opts.titlePx),
    ...descriptionChecks(r.description),
    ...keywordChecks(r, opts.focus ?? []),
    ...sourceChecks(r),
  ];
}

const PENALTY: Record<Level, number> = { error: 40, warn: 15, tip: 4, info: 0, ok: 0 };

/** Nota de 0 a 100 a partir de las comprobaciones. */
export const snippetScore = (checks: Check[]) => Math.max(0, 100 - checks.reduce((n, c) => n + PENALTY[c.level], 0));

/** Desde qué nota se pinta en verde (good) o en ámbar (fair); por debajo, en rojo (poor). */
export const SCORE_TONES = { good: 85, fair: 60 } as const;
export type ScoreTone = 'good' | 'fair' | 'poor';

/** Color de una nota (insignia, punto de cada idioma, informe). */
export const scoreTone = (score: number): ScoreTone =>
  score >= SCORE_TONES.good ? 'good' : score >= SCORE_TONES.fair ? 'fair' : 'poor';

/** Texto de la URL tal como lo pinta Google: «https://mariakokulina.com › es › bodas». */
export const breadcrumbUrl = (url: string) => {
  try {
    const u = new URL(url);
    return [`${u.protocol}//${u.host}`, ...u.pathname.split('/').filter(Boolean).map(decodeURIComponent)].join(' › ');
  } catch {
    return url;
  }
};
