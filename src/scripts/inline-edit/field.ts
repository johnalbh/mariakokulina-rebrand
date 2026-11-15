// Un texto editable de la página (uno o varios elementos con el mismo data-cms) y cómo se le nombra a Maria.
import type { TextKind } from '../../lib/cms/format';

export interface Field {
  /** «archivo:ruta», p. ej. «home:hero.title» */
  ref: string;
  file: string;
  path: string;
  els: HTMLElement[];
}

export const kindOf = (el: HTMLElement): TextKind => (el.dataset.cmsKind as TextKind | undefined) ?? 'plain';

export function parseRef(ref: string): { file: string; path: string } {
  const i = ref.indexOf(':');
  return { file: ref.slice(0, i), path: ref.slice(i + 1) };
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

const FILES: Record<string, string> = { testimonials: 'Testimonios', settings: 'Pie de página' };

const isIndex = (s: string) => /^\d+$/.test(s);

/** «Preguntas frecuentes · Pregunta nº 3», «Ciudad Malaga · Rincones favoritos · Descripción nº 2»… */
export function fieldLabel(file: string, path: string): string {
  const segs = path.split('.');
  const name = [...segs].reverse().find((s) => !isIndex(s)) ?? path;
  const idx = segs.findLast(isIndex);
  const item = `${NAMES[name] ?? name}${idx === undefined ? '' : ` nº ${Number(idx) + 1}`}`;
  const city = file.startsWith('cities/') ? `Ciudad ${file.slice('cities/'.length).replace(/^./, (c) => c.toUpperCase())}` : FILES[file];
  const section = segs.length > 1 ? SECTIONS[segs[0]] : undefined;
  return [city, section, item].filter(Boolean).join(' · ');
}

export const HINTS: Record<TextKind, string> = {
  plain: 'Intro = terminar · Esc = deshacer este texto',
  rich: 'La palabra entre *asteriscos* sale en bronce · Intro = nueva línea · Esc = deshacer',
  paras: 'Deja una línea en blanco entre párrafos (Intro dos veces) · Esc = deshacer',
};
