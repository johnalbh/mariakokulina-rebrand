// Importa una carpeta de fotos como ÁLBUM del portafolio.
//
//   node scripts/import-album.mjs --src "<carpeta>" --title "Boda de Thor y Julie" \
//        [--category wedding] [--location Marbella] [--date "Agosto 2025"] \
//        [--slug boda-thor-y-julie] [--cover 1] [--draft] [--limit N]
//
// · Ordena por fecha de captura (EXIF); las fotos sin fecha van al final, por nombre de archivo.
//   Con --order <archivo.json> respeta un orden explícito: [{ "file": "x.jpg" }, …] o ["x.jpg", …].
// · Renombra a <slug>-001.jpg … y genera 1600 px (vista, con la firma de Maria) + 960 px (rejilla) + 480 px (miniatura).
// · SIN filtros: color natural, solo redimensionado y un enfoque mínimo.
// · Destino: public/photos/albums/<slug>/ + alta en src/data/albums.json.
//   Si hay SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY, sube al bucket `albums`
//   y guarda el álbum en la tabla `albums` (producción).
// Las funciones exportadas no tocan disco ni red (las prueba tests/unit/albums/import-album.test.ts).
import sharp from 'sharp';
import { stampedJpeg } from '../src/lib/albums/watermark.ts';
import { readdirSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { join, basename } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';

export const USAGE = 'Uso: node scripts/import-album.mjs --src "<carpeta>" --title "<título>" [--category wedding] [--location ...] [--date ...] [--slug ...] [--cover N] [--draft] [--limit N]';
/** Las mismas que src/lib/albums/types.ts (CATEGORIES). */
export const CATEGORIES = ['wedding', 'couple', 'family', 'portrait', 'commercial'];
/** Lado mayor de cada versión, como src/lib/albums/types.ts (PHOTO_SIZES). */
export const SIZES = { large: 1600, mid: 960, thumb: 480 };
export const IMAGE_FILE = /\.(jpe?g|png|webp|tiff?)$/i;
export const MONTHS_ES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const JSON_PATH = 'src/data/albums.json';
const PHOTOS_DIR = 'public/photos/albums';
const BUCKET = 'albums';

/** Argumentos mal puestos: se explica y se sale sin tocar nada. */
export class UsageError extends Error {}

/** Como slugify() de src/lib/albums/types.ts, pero sin dirección de reserva: aquí la dirección
 *  identifica el álbum que se reemplaza al reimportar, así que no puede inventarse. */
export const slugify = (s) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export function parseArgs(argv) {
  const arg = (name, def = undefined) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : def; };
  const flag = (name) => argv.includes(`--${name}`);
  const src = arg('src');
  const title = arg('title');
  if (!src || !title) throw new UsageError(USAGE);
  // Un título sin letras latinas (p. ej. en ucraniano) daba una dirección vacía y se borraba
  // public/photos/albums/ entero al preparar la carpeta del álbum.
  const slug = slugify(arg('slug') || title);
  if (!slug) throw new UsageError('No se puede sacar la dirección web del título (no tiene letras latinas). Añade --slug, p. ej. --slug boda-ana-y-luis');
  const category = arg('category', 'wedding');
  if (!CATEGORIES.includes(category)) throw new UsageError(`Categoría desconocida «${category}». Usa una de: ${CATEGORIES.join(', ')}`);
  const limit = arg('limit') ? Number(arg('limit')) : Infinity;
  if (!(limit > 0)) throw new UsageError('--limit tiene que ser un número mayor que 0');
  return {
    src, title, slug, category,
    location: arg('location', ''),
    /** undefined = el mes de la primera foto con fecha. */
    date: arg('date'),
    cover: Number(arg('cover', '1')),
    limit,
    published: !flag('draft'),
    order: arg('order'),
  };
}

// ── Fecha de captura desde el EXIF (sin dependencias) ──
// Lee DateTimeOriginal (0x9003) del IFD Exif; si no está, DateTimeDigitized (0x9004)
// y por último DateTime (0x0132). Ojo: el primer sello de fecha del blob suele ser
// la fecha de *retoque*, así que no vale con buscarla con una expresión regular.
const TAG = { exifIfd: 0x8769, gpsIfd: 0x8825, dateTimeOriginal: 0x9003, dateTimeDigitized: 0x9004, dateTime: 0x0132 };
const ASCII = 2;
const EXIF_DATE_LENGTH = 19; // «AAAA:MM:DD hh:mm:ss»
const MAX_IFD_ENTRIES = 512;

export const exifDate = (buf) => {
  if (!buf || buf.length < 16) return null;
  const base = buf.subarray(0, 4).toString('latin1') === 'Exif' ? 6 : 0;
  const byteOrder = buf.subarray(base, base + 2).toString('latin1');
  if (byteOrder !== 'II' && byteOrder !== 'MM') return null;
  const le = byteOrder === 'II';
  const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const found = {};
  const walk = (off, depth) => {
    if (depth > 2 || off <= 0 || off + 2 > buf.length - base) return;
    const p0 = base + off;
    const n = u16(p0);
    if (n > MAX_IFD_ENTRIES) return;
    for (let i = 0; i < n; i++) {
      const e = p0 + 2 + i * 12;
      if (e + 12 > buf.length) return;
      const tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      if (tag === TAG.exifIfd || tag === TAG.gpsIfd) { walk(u32(e + 8), depth + 1); continue; }
      if ((tag === TAG.dateTimeOriginal || tag === TAG.dateTimeDigitized || tag === TAG.dateTime) && type === ASCII && count >= EXIF_DATE_LENGTH) {
        const vo = base + u32(e + 8);
        if (vo + EXIF_DATE_LENGTH <= buf.length) found[tag] = buf.subarray(vo, vo + EXIF_DATE_LENGTH).toString('latin1');
      }
    }
  };
  walk(u32(base + 4), 0);
  const v = found[TAG.dateTimeOriginal] || found[TAG.dateTimeDigitized] || found[TAG.dateTime];
  const m = v && v.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) : null;
};

/** Orden de captura: las fotos con fecha, de la más antigua a la más nueva; las que no tienen, al final
 *  por nombre. (Comparar por fecha solo cuando ambas la tienen no es un orden coherente y las desordenaba.) */
export const byCapture = (a, b) => {
  if (a.date && b.date) return a.date - b.date || a.file.localeCompare(b.file);
  if (a.date || b.date) return a.date ? -1 : 1;
  return a.file.localeCompare(b.file);
};

/** Orden explícito de --order: las listadas en su orden y las demás al final por nombre. */
export function sortByOrderFile(items, list) {
  const rank = new Map(list.map((x, i) => [typeof x === 'string' ? x : x.file, i]));
  const pos = (f) => rank.get(f) ?? Number.MAX_SAFE_INTEGER;
  const sorted = [...items].sort((a, b) => pos(a.file) - pos(b.file) || a.file.localeCompare(b.file));
  return { sorted, unlisted: items.filter((i) => !rank.has(i.file)).length };
}

/** «Agosto 2025» a partir de una fecha ('' sin fecha). */
export const albumMonth = (date) => (date ? `${MONTHS_ES[date.getUTCMonth()]} ${date.getUTCFullYear()}` : '');

/** id de la portada: la foto nº `n` (contando desde 1), ajustada al rango; null sin fotos. */
export const coverIdAt = (photos, n) => photos[Math.min(Math.max(n, 1), photos.length) - 1]?.id ?? null;

/** Lista de albums.json con el álbum dado: reemplaza el de la misma dirección (conservando su id)
 *  o lo pone el primero; renumera el orden. */
export function upsertLocal(all, album) {
  const list = [...all];
  const i = list.findIndex((a) => a.slug === album.slug);
  if (i >= 0) list[i] = { ...album, id: list[i].id }; else list.unshift(album);
  return list.map((a, k) => ({ ...a, sort: k }));
}

/** Las tres versiones de una foto. Sin filtros: solo giro EXIF, reducción y un enfoque mínimo.
 *  La grande lleva la firma de Maria (src/lib/albums/watermark.ts); la intermedia y la miniatura, no. */
async function resizeVersions(path) {
  const img = sharp(path).rotate();
  const inside = (side) => ({ width: side, height: side, fit: 'inside', withoutEnlargement: true });
  const large = await stampedJpeg(img.clone().resize(inside(SIZES.large)).sharpen({ sigma: 0.5 }));
  const mid = await img.clone().resize(inside(SIZES.mid)).sharpen({ sigma: 0.5 }).jpeg({ quality: 80, mozjpeg: true, progressive: true }).toBuffer();
  const thumb = await img.clone().resize(inside(SIZES.thumb)).jpeg({ quality: 74, mozjpeg: true, progressive: true }).toBuffer();
  return { large: large.data, mid, thumb, width: large.info.width, height: large.info.height };
}

/** Destino local: public/photos/albums/<slug>/ (se vacía antes) + src/data/albums.json. */
function localTarget(slug) {
  const dir = join(PHOTOS_DIR, slug);
  return {
    label: '→ Destino: almacén local (public/photos/albums + src/data/albums.json)',
    prepare() {
      if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
    },
    async put(name, data) {
      writeFileSync(join(dir, name), data);
      return `/photos/albums/${slug}/${name}`;
    },
    async save(album) {
      const all = existsSync(JSON_PATH) ? JSON.parse(readFileSync(JSON_PATH, 'utf8')) : [];
      writeFileSync(JSON_PATH, JSON.stringify(upsertLocal(all, album), null, 2));
    },
  };
}

/** Destino Supabase: bucket `albums` + tabla `albums` (reimportar conserva el id del álbum). */
async function supabaseTarget(slug, url, key) {
  const { createClient } = await import('@supabase/supabase-js');
  const supa = createClient(url, key, { auth: { persistSession: false } });
  return {
    label: '→ Destino: Supabase (bucket "albums" + tabla "albums")',
    prepare() {},
    async put(name, data) {
      const path = `${slug}/${name}`;
      const { error } = await supa.storage.from(BUCKET).upload(path, data, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
      if (error) throw error;
      return supa.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
    },
    async save(album) {
      const { data: prev } = await supa.from('albums').select('id').eq('slug', slug).maybeSingle();
      if (prev?.id) album.id = prev.id;
      const { error } = await supa.from('albums').upsert({ id: album.id, slug: album.slug, sort: album.sort, published: album.published, data: album, updated_at: album.updatedAt }, { onConflict: 'id' });
      if (error) throw error;
    },
  };
}

async function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (e) {
    if (!(e instanceof UsageError)) throw e;
    console.error(e.message);
    process.exit(1);
  }

  const files = readdirSync(opts.src).filter((f) => IMAGE_FILE.test(f)).sort();
  if (!files.length) { console.error(`No hay imágenes en ${opts.src}`); process.exit(1); }

  console.log(`Leyendo ${files.length} fotos de ${opts.src}…`);
  let items = [];
  for (const file of files) items.push({ file, date: exifDate((await sharp(join(opts.src, file)).metadata()).exif) });
  if (opts.order) {
    const { sorted, unlisted } = sortByOrderFile(items, JSON.parse(readFileSync(opts.order, 'utf8')));
    items = sorted;
    console.log(`Orden explícito desde ${opts.order}${unlisted ? ` (${unlisted} fotos no listadas van al final)` : ''}`);
  } else {
    items.sort(byCapture);
  }
  const picked = items.slice(0, opts.limit);
  // Fecha del álbum: mes de la primera foto, salvo que se pase --date
  const date = opts.date ?? albumMonth(picked.find((p) => p.date)?.date);

  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  const target = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY ? await supabaseTarget(opts.slug, SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY) : localTarget(opts.slug);
  console.log(target.label);
  target.prepare();

  const photos = [];
  for (const [k, it] of picked.entries()) {
    const n = k + 1;
    const name = `${opts.slug}-${String(n).padStart(3, '0')}`;
    const v = await resizeVersions(join(opts.src, it.file));
    const src = await target.put(`${name}.jpg`, v.large);
    const mid = await target.put(`${name}-mid.jpg`, v.mid);
    const thumb = await target.put(`${name}-thumb.jpg`, v.thumb);
    photos.push({ id: name, src, thumb, mid, w: v.width, h: v.height, alt: `${opts.title} — ${basename(it.file)}` });
    if (n % 20 === 0 || n === picked.length) console.log(`  ✓ ${n} / ${picked.length}`);
  }

  const album = {
    id: randomUUID(),
    slug: opts.slug,
    title: opts.title,
    category: opts.category,
    location: opts.location,
    date,
    coverId: coverIdAt(photos, opts.cover),
    published: opts.published,
    sort: 0,
    photos,
    updatedAt: new Date().toISOString(),
  };
  await target.save(album);

  console.log(`\n✓ Álbum "${opts.title}" (${photos.length} fotos) → /es/portafolio/${opts.slug}`);
  console.log(`  categoría: ${opts.category} · lugar: ${opts.location || '—'} · fecha: ${date || '—'} · ${opts.published ? 'publicado' : 'borrador'}`);
}

// Solo se ejecuta como comando (`node scripts/import-album.mjs …`), no al importarlo desde los tests.
const isCli = Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) await main(process.argv.slice(2));
