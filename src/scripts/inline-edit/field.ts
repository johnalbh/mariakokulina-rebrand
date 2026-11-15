// Un texto editable de la página (uno o varios elementos con el mismo data-cms) y cómo se le nombra a Maria.
import { TEXT_KINDS, type TextKind } from '../../lib/cms/format';

export interface Field {
  /** «archivo:ruta», p. ej. «home:hero.title» */
  ref: string;
  file: string;
  path: string;
  els: HTMLElement[];
}

export const kindOf = (el: HTMLElement): TextKind => {
  const kind = el.dataset.cmsKind as TextKind | undefined;
  return kind && TEXT_KINDS.includes(kind) ? kind : 'plain';
};

/** «home:hero.title» → { file: 'home', path: 'hero.title' } */
export function parseRef(ref: string): { file: string; path: string } {
  const i = ref.indexOf(':');
  return { file: ref.slice(0, i), path: ref.slice(i + 1) };
}

/** { file: 'home', path: 'hero.title' } → «home:hero.title» (el data-cms de sus elementos) */
export const refOf = ({ file, path }: { file: string; path: string }) => `${file}:${path}`;

/** Los textos editables de la página, por referencia (un mismo texto puede salir en varios sitios). */
export function collectFields(root: ParentNode): Map<string, Field> {
  const fields = new Map<string, Field>();
  for (const el of root.querySelectorAll<HTMLElement>('[data-cms]')) {
    const ref = el.dataset.cms ?? '';
    let field = fields.get(ref);
    if (!field) fields.set(ref, (field = { ref, ...parseRef(ref), els: [] }));
    field.els.push(el);
  }
  return fields;
}

/** Archivos con textos en todas las páginas (pie, testimonios): no dicen de qué página se trata. */
const SHARED_FILES = new Set(['settings', 'testimonials']);

/** El archivo de content/ con más textos en la página (para el enlace «Fotos y listas» de Keystatic). */
export function mainFile(fields: Iterable<Field>): string | undefined {
  const counts = new Map<string, number>();
  for (const f of fields) if (!SHARED_FILES.has(f.file)) counts.set(f.file, (counts.get(f.file) ?? 0) + f.els.length);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

const SECTIONS: Record<string, string> = {
  hero: 'Portada', intro: 'Presentación', about: 'Sobre mí', portfolio: 'Portafolio', services: 'Servicios',
  destinations: 'Destinos', process: 'Cómo funciona', faq: 'Preguntas frecuentes', inquire: 'Consulta tu fecha',
  instagram: 'Instagram', collections: 'Colecciones', destination: 'Destino y viajes', reserve: 'Reserva tu fecha',
  spots: 'Rincones favoritos', home: 'Tarjeta en la home',
};

const NAMES: Record<string, string> = {
  label: 'Rótulo pequeño', pre: 'Rótulo pequeño', title: 'Título', subtitle: 'Subtítulo', text: 'Texto', body: 'Texto',
  ctaPrimary: 'Botón principal', ctaSecondary: 'Enlace secundario', cta: 'Texto del enlace', q: 'Pregunta', a: 'Respuesta',
  quote: 'Testimonio', name: 'Nombre', tag: 'Tipo · lugar', style: 'Estilo', scarcity: 'Frase de disponibilidad',
  sub: 'Texto bajo el título', trust: 'Línea final', credentials: 'Trabajos / clientes', highlights: 'Dato destacado',
  features: 'Incluye', badge: 'Etiqueta «más elegida»', tagline: 'Frase', addonsLabel: 'Rótulo de los extras',
  addons: 'Extra', intro: 'Texto de presentación', blurb: 'Descripción', rating: 'Línea de valoración',
  footerTagline: 'Frase del pie de página', footerLocation: 'Lugar del pie de página',
};

const FILE_NAMES: Record<string, string> = { testimonials: 'Testimonios', settings: 'Pie de página' };
const CITY_PREFIX = 'cities/';

const isIndex = (s: string) => /^\d+$/.test(s);
const capitalize = (s: string) => s.replace(/^./, (c) => c.toUpperCase());

/** «Preguntas frecuentes · Pregunta nº 3», «Ciudad Malaga · Rincones favoritos · Descripción nº 2»… */
export function fieldLabel(file: string, path: string): string {
  const segs = path.split('.');
  const name = [...segs].reverse().find((s) => !isIndex(s)) ?? path;
  const idx = segs.findLast(isIndex);
  const item = `${NAMES[name] ?? name}${idx === undefined ? '' : ` nº ${Number(idx) + 1}`}`;
  const where = file.startsWith(CITY_PREFIX) ? `Ciudad ${capitalize(file.slice(CITY_PREFIX.length))}` : FILE_NAMES[file];
  const section = segs.length > 1 ? SECTIONS[segs[0]] : undefined;
  return [where, section, item].filter(Boolean).join(' · ');
}

export const HINTS: Record<TextKind, string> = {
  plain: 'Intro = terminar · Esc = deshacer este texto',
  rich: 'La palabra entre *asteriscos* sale en bronce · Intro = nueva línea · Esc = deshacer',
  paras: 'Deja una línea en blanco entre párrafos (Intro dos veces) · Esc = deshacer',
};
