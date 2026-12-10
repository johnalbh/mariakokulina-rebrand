// Preselección del visitante: las fotos que marca con ♡ en el visor, con un comentario por foto.
// Viaja entera dentro de un enlace (/<lang>/seleccion/?s=…) que se envía a Maria por WhatsApp:
// sin base de datos ni datos guardados en el servidor. Este módulo lo comparten el navegador
// (codificar al enviar) y el servidor (decodificar al abrir el enlace), así que solo usa APIs web.
//
// Formato de ?s=: «z» + JSON comprimido (deflate-raw) en base64url, o «j» + JSON sin comprimir si el
// navegador no tiene CompressionStream. El JSON es compacto: { v: 1, n?: nombre, m?: mensaje,
// i: [[src, thumb?, título?, comentario?, álbum?, nº de fotos?], …] }.
//
// Cada elemento es una foto o un álbum entero («♡ Me gusta el álbum»): este lleva `album` (su dirección) y
// `count`, y su `src`/`thumb` son la portada. Un álbum cuenta como un elemento.

export interface SelectionItem {
  /** Foto grande (la del visor); en un álbum, su portada. Identidad de una foto: ver itemKey(). */
  src: string;
  /** Miniatura para las rejillas (si no hay, se usa la grande). */
  thumb?: string;
  /** De dónde viene: título del álbum o de la página. */
  title?: string;
  /** Comentario del visitante para Maria. */
  note?: string;
  /** Álbum entero: su slug (/<lang>/portafolio/<slug>/). Sin él, el elemento es una sola foto. */
  album?: string;
  /** Álbum entero: cuántas fotos tiene. */
  count?: number;
}

export interface Selection {
  name?: string;
  message?: string;
  items: SelectionItem[];
}

/** Límites de una preselección: los aplica el navegador al guardar y el servidor al leer un enlace. */
export const LIMITS = {
  items: 60,
  note: 300,
  title: 120,
  name: 60,
  message: 600,
  url: 400,
  /** Longitud máxima de ?s= (los enlaces muy largos fallan en algunos móviles al abrir WhatsApp). */
  param: 16_000,
  /** JSON descomprimido máximo: protege al servidor de un enlace que «explote» al descomprimirse. */
  json: 128_000,
} as const;

const FORMAT_VERSION = 1;

/**
 * Solo fotos de la propia web: así nadie puede fabricar un enlace que muestre imágenes ajenas bajo el
 * dominio de Maria. Fotos de álbumes (/photos/…), imágenes de las páginas (/_assets/…, generadas al
 * compilar) y el bucket público `albums` de Supabase.
 */
const OWN_PHOTO = /^\/(?:photos|_assets)\/[\w.~%/-]+$/;
const SUPABASE_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/albums\/[\w.~%/-]+$/;
/** En `astro dev` las imágenes de las páginas salen de /_image?href=… (no existen al compilar). */
const DEV_IMAGE = /^\/_image\?[\w.~%&=/-]+$/;

export interface CodecOptions {
  /** Acepta las URLs /_image?… de `astro dev`. */
  dev?: boolean;
}

export function isPhotoUrl(url: unknown, { dev = false }: CodecOptions = {}): url is string {
  if (typeof url !== 'string' || url.length > LIMITS.url || url.includes('..')) return false;
  return OWN_PHOTO.test(url) || SUPABASE_PHOTO.test(url) || (dev && DEV_IMAGE.test(url));
}

/** Slug de álbum (slugify(): minúsculas, cifras y guiones; nada que pueda salirse de la dirección). */
const ALBUM_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,78}[a-z0-9])?$/;
/** Fotos de un álbum entero: un número razonable o nada. */
const MAX_ALBUM_PHOTOS = 10_000;

/** Identidad de un elemento de la preselección: la foto, o el álbum entero (una portada puede estar en los dos). */
export const itemKey = (item: Pick<SelectionItem, 'src' | 'album'>): string => (item.album ? `album:${item.album}` : item.src);

/** ¿Es una foto suelta (y no un álbum entero)? */
export const isPhotoItem = (item: Pick<SelectionItem, 'album'>): boolean => !item.album;

/** Texto libre: sin caracteres de control (salvo saltos de línea), recortado y sin espacios sobrantes. */
const cleanText = (value: unknown, max: number): string | undefined => {
  if (typeof value !== 'string') return undefined;
  // eslint-disable-next-line no-control-regex
  // Al cortar en `max` no se deja medio emoji (un sustituto UTF-16 suelto rompe encodeURIComponent → WhatsApp)
  const text = value.replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, '').trim().slice(0, max).replace(/[\uD800-\uDBFF]$/, '').trim();
  return text || undefined;
};

/** Una preselección válida a partir de cualquier dato: descarta fotos ajenas o repetidas y recorta los textos. */
export function sanitizeSelection(input: unknown, options: CodecOptions = {}): Selection {
  const raw = (input && typeof input === 'object' ? input : {}) as Partial<Record<keyof Selection, unknown>>;
  const seen = new Set<string>();
  const items: SelectionItem[] = [];
  for (const entry of Array.isArray(raw.items) ? raw.items : []) {
    if (items.length >= LIMITS.items) break;
    const item = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
    if (!isPhotoUrl(item.src, options)) continue;
    // Un álbum con un slug que no lo es se descarta (no se convierte en foto suelta)
    if (item.album !== undefined && item.album !== '' && (typeof item.album !== 'string' || !ALBUM_SLUG.test(item.album))) continue;
    const album = typeof item.album === 'string' && item.album ? item.album : undefined;
    const key = itemKey({ src: item.src, album });
    if (seen.has(key)) continue;
    seen.add(key);
    const count = Number(item.count);
    items.push(dropEmpty({
      src: item.src,
      thumb: isPhotoUrl(item.thumb, options) ? item.thumb : undefined,
      title: cleanText(item.title, LIMITS.title),
      note: cleanText(item.note, LIMITS.note),
      album,
      count: album && Number.isInteger(count) && count > 0 && count <= MAX_ALBUM_PHOTOS ? count : undefined,
    }));
  }
  return dropEmpty({ name: cleanText(raw.name, LIMITS.name), message: cleanText(raw.message, LIMITS.message), items });
}

/** Quita las claves sin valor (los datos guardados y los enlaces quedan más cortos). */
function dropEmpty<T extends object>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

// ── Forma compacta (la que va en el enlace) ──

type CompactItem = [string, string?, string?, string?, string?, number?];
interface Compact { v: number; n?: string; m?: string; i: CompactItem[] }

function toCompact(sel: Selection): Compact {
  const i = sel.items.map((it): CompactItem => {
    const row: CompactItem = [it.src, it.thumb ?? '', it.title ?? '', it.note ?? '', it.album ?? '', it.count ?? 0];
    while (row.length > 1 && !row[row.length - 1]) row.pop();
    return row;
  });
  return dropEmpty({ v: FORMAT_VERSION, n: sel.name, m: sel.message, i });
}

function fromCompact(data: unknown): unknown {
  const c = (data && typeof data === 'object' ? data : {}) as Partial<Compact>;
  if (c.v !== FORMAT_VERSION || !Array.isArray(c.i)) return null;
  const items = c.i.map((row) => (Array.isArray(row)
    ? { src: row[0], thumb: row[1] || undefined, title: row[2], note: row[3], album: row[4] || undefined, count: row[5] }
    : null));
  return { name: c.n, message: c.m, items };
}

// ── base64url ──

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array | null {
  if (!/^[\w-]*$/.test(text)) return null;
  try {
    const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(binary, (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

// ── Compresión (CompressionStream: navegadores modernos y Node ≥ 21) ──

const canCompress = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

async function readAll(stream: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array | null> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

const pipe = (bytes: Uint8Array, transform: CompressionStream | DecompressionStream) =>
  new Blob([bytes as BlobPart]).stream().pipeThrough(transform) as ReadableStream<Uint8Array>;

/** Preselección → valor de ?s= (vacío si no hay fotos). */
export async function encodeSelection(sel: Selection, options: CodecOptions = {}): Promise<string> {
  const clean = sanitizeSelection(sel, options);
  if (!clean.items.length) return '';
  const json = new TextEncoder().encode(JSON.stringify(toCompact(clean)));
  if (!canCompress()) return `j${toBase64Url(json)}`;
  const packed = await readAll(pipe(json, new CompressionStream('deflate-raw')), Infinity);
  return `z${toBase64Url(packed!)}`;
}

/** Valor de ?s= → preselección válida, o null si el enlace está roto, es demasiado largo o no trae fotos. */
export async function decodeSelection(param: string | null | undefined, options: CodecOptions = {}): Promise<Selection | null> {
  if (!param || param.length > LIMITS.param) return null;
  const bytes = fromBase64Url(param.slice(1));
  if (!bytes) return null;
  let json: Uint8Array | null = null;
  try {
    if (param[0] === 'j') json = bytes.length <= LIMITS.json ? bytes : null;
    else if (param[0] === 'z' && canCompress()) json = await readAll(pipe(bytes, new DecompressionStream('deflate-raw')), LIMITS.json);
  } catch {
    return null; // datos comprimidos corruptos
  }
  if (!json) return null;
  try {
    const sel = sanitizeSelection(fromCompact(JSON.parse(new TextDecoder().decode(json))), options);
    return sel.items.length ? sel : null;
  } catch {
    return null;
  }
}
