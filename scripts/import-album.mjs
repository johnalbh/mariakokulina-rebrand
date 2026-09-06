// Importa una carpeta de fotos como ÁLBUM del portafolio.
//
//   node scripts/import-album.mjs --src "<carpeta>" --title "Boda de Thor y Julie" \
//        [--category wedding] [--location Marbella] [--date "Agosto 2025"] \
//        [--slug boda-thor-y-julie] [--cover 1] [--draft] [--limit N]
//
// · Ordena por fecha de captura (EXIF) y, si no hay, por nombre de archivo.
//   Con --order <archivo.json> respeta un orden explícito: [{ "file": "x.jpg" }, …] o ["x.jpg", …].
// · Renombra a <slug>-001.jpg … y genera 1600 px (vista) + 960 px (rejilla) + 480 px (miniatura).
// · SIN filtros: color natural, solo redimensionado y un enfoque mínimo.
// · Destino: public/photos/albums/<slug>/ + alta en src/data/albums.json.
//   Si hay SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY, sube al bucket `albums`
//   y guarda el álbum en la tabla `albums` (producción).
import sharp from 'sharp';
import { readdirSync, mkdirSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { randomUUID } from 'node:crypto';

const args = process.argv.slice(2);
const arg = (name, def = undefined) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : def; };
const flag = (name) => args.includes(`--${name}`);

const SRC = arg('src');
const TITLE = arg('title');
if (!SRC || !TITLE) { console.error('Uso: node scripts/import-album.mjs --src "<carpeta>" --title "<título>" [--category wedding] [--location ...] [--date ...] [--slug ...] [--cover N] [--draft] [--limit N]'); process.exit(1); }

const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const SLUG = slugify(arg('slug') || TITLE);
const CATEGORY = arg('category', 'wedding');
const LOCATION = arg('location', '');
const COVER = Number(arg('cover', '1'));
const LIMIT = arg('limit') ? Number(arg('limit')) : Infinity;
const PUBLISHED = !flag('draft');

const LARGE = 1600, MID = 960, THUMB = 480;
const OUT_DIR = join('public/photos/albums', SLUG);
const JSON_PATH = 'src/data/albums.json';

// ── Fecha de captura desde el EXIF (sin dependencias) ──
// Lee DateTimeOriginal (0x9003) del IFD Exif; si no está, DateTimeDigitized (0x9004)
// y por último DateTime (0x0132). Ojo: el primer sello de fecha del blob suele ser
// la fecha de *retoque*, así que no vale con buscarla con una expresión regular.
const exifDate = (buf) => {
  if (!buf || buf.length < 16) return null;
  let base = 0;
  if (buf.slice(0, 4).toString('latin1') === 'Exif') base = 6;
  const bo = buf.slice(base, base + 2).toString('latin1');
  if (bo !== 'II' && bo !== 'MM') return null;
  const le = bo === 'II';
  const u16 = (o) => (le ? buf.readUInt16LE(o) : buf.readUInt16BE(o));
  const u32 = (o) => (le ? buf.readUInt32LE(o) : buf.readUInt32BE(o));
  const found = {};
  const walk = (off, depth) => {
    if (depth > 2 || off <= 0 || off + 2 > buf.length - base) return;
    const p0 = base + off;
    const n = u16(p0);
    if (n > 512) return;
    for (let i = 0; i < n; i++) {
      const e = p0 + 2 + i * 12;
      if (e + 12 > buf.length) return;
      const tag = u16(e), type = u16(e + 2), count = u32(e + 4);
      if (tag === 0x8769 || tag === 0x8825) { walk(u32(e + 8), depth + 1); continue; }
      if ((tag === 0x9003 || tag === 0x9004 || tag === 0x0132) && type === 2 && count >= 19) {
        const vo = base + u32(e + 8);
        if (vo + 19 <= buf.length) found[tag] = buf.slice(vo, vo + 19).toString('latin1');
      }
    }
  };
  walk(u32(base + 4), 0);
  const v = found[0x9003] || found[0x9004] || found[0x0132];
  const m = v && v.match(/(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  return m ? new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`) : null;
};
const MONTHS_ES = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];

const files = readdirSync(SRC).filter((f) => /\.(jpe?g|png|webp|tiff?)$/i.test(f)).sort();
if (!files.length) { console.error(`No hay imágenes en ${SRC}`); process.exit(1); }

console.log(`Leyendo ${files.length} fotos de ${SRC}…`);
const items = [];
for (const f of files) {
  const meta = await sharp(join(SRC, f)).metadata();
  items.push({ file: f, date: exifDate(meta.exif) });
}
const ORDER_FILE = arg('order');
if (ORDER_FILE) {
  const raw = JSON.parse(readFileSync(ORDER_FILE, 'utf8'));
  const names = raw.map((x) => (typeof x === 'string' ? x : x.file));
  const rank = new Map(names.map((f, i) => [f, i]));
  items.sort((a, b) => (rank.has(a.file) ? rank.get(a.file) : 1e9) - (rank.has(b.file) ? rank.get(b.file) : 1e9) || a.file.localeCompare(b.file));
  const missing = items.filter((i) => !rank.has(i.file)).length;
  console.log(`Orden explícito desde ${ORDER_FILE}${missing ? ` (${missing} fotos no listadas van al final)` : ''}`);
} else {
  items.sort((a, b) => (a.date && b.date ? a.date - b.date : 0) || a.file.localeCompare(b.file));
}
const picked = items.slice(0, LIMIT);

// Fecha del álbum: mes de la primera foto, salvo que se pase --date
const first = picked.find((p) => p.date)?.date;
const DATE = arg('date', first ? `${MONTHS_ES[first.getUTCMonth()]} ${first.getUTCFullYear()}` : '');

// ── Supabase opcional ──
const SUPA_URL = process.env.SUPABASE_URL, SUPA_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
let supa = null;
if (SUPA_URL && SUPA_KEY) {
  const { createClient } = await import('@supabase/supabase-js');
  supa = createClient(SUPA_URL, SUPA_KEY, { auth: { persistSession: false } });
  console.log('→ Destino: Supabase (bucket "albums" + tabla "albums")');
} else {
  console.log('→ Destino: almacén local (public/photos/albums + src/data/albums.json)');
  if (existsSync(OUT_DIR)) rmSync(OUT_DIR, { recursive: true, force: true });
  mkdirSync(OUT_DIR, { recursive: true });
}

const photos = [];
let n = 0;
for (const it of picked) {
  n++;
  const id = String(n).padStart(3, '0');
  const name = `${SLUG}-${id}`;
  const img = sharp(join(SRC, it.file)).rotate();
  const large = await img.clone().resize({ width: LARGE, height: LARGE, fit: 'inside', withoutEnlargement: true })
    .sharpen({ sigma: 0.5 }).jpeg({ quality: 82, mozjpeg: true, progressive: true }).toBuffer({ resolveWithObject: true });
  const mid = await img.clone().resize({ width: MID, height: MID, fit: 'inside', withoutEnlargement: true })
    .sharpen({ sigma: 0.5 }).jpeg({ quality: 80, mozjpeg: true, progressive: true }).toBuffer();
  const thumb = await img.clone().resize({ width: THUMB, height: THUMB, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 74, mozjpeg: true, progressive: true }).toBuffer();

  let src, thumbUrl, midUrl;
  if (supa) {
    const up = async (path, body) => {
      const { error } = await supa.storage.from('albums').upload(path, body, { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
      if (error) throw error;
      return supa.storage.from('albums').getPublicUrl(path).data.publicUrl;
    };
    src = await up(`${SLUG}/${name}.jpg`, large.data);
    midUrl = await up(`${SLUG}/${name}-mid.jpg`, mid);
    thumbUrl = await up(`${SLUG}/${name}-thumb.jpg`, thumb);
  } else {
    writeFileSync(join(OUT_DIR, `${name}.jpg`), large.data);
    writeFileSync(join(OUT_DIR, `${name}-mid.jpg`), mid);
    writeFileSync(join(OUT_DIR, `${name}-thumb.jpg`), thumb);
    src = `/photos/albums/${SLUG}/${name}.jpg`;
    midUrl = `/photos/albums/${SLUG}/${name}-mid.jpg`;
    thumbUrl = `/photos/albums/${SLUG}/${name}-thumb.jpg`;
  }
  photos.push({ id: name, src, thumb: thumbUrl, mid: midUrl, w: large.info.width, h: large.info.height, alt: `${TITLE} — ${basename(it.file)}` });
  if (n % 20 === 0 || n === picked.length) console.log(`  ✓ ${n} / ${picked.length}`);
}

const album = {
  id: randomUUID(),
  slug: SLUG,
  title: TITLE,
  category: CATEGORY,
  location: LOCATION,
  date: DATE,
  coverId: photos[Math.min(Math.max(COVER, 1), photos.length) - 1]?.id ?? null,
  published: PUBLISHED,
  sort: 0,
  photos,
  updatedAt: new Date().toISOString(),
};

if (supa) {
  const { data: prev } = await supa.from('albums').select('id').eq('slug', SLUG).maybeSingle();
  if (prev?.id) album.id = prev.id;
  const { error } = await supa.from('albums').upsert({ id: album.id, slug: album.slug, sort: album.sort, published: album.published, data: album, updated_at: album.updatedAt }, { onConflict: 'id' });
  if (error) throw error;
} else {
  const all = existsSync(JSON_PATH) ? JSON.parse(readFileSync(JSON_PATH, 'utf8')) : [];
  const i = all.findIndex((a) => a.slug === SLUG);
  if (i >= 0) { album.id = all[i].id; all[i] = album; } else { all.unshift(album); }
  all.forEach((a, k) => { a.sort = k; });
  writeFileSync(JSON_PATH, JSON.stringify(all, null, 2));
}

console.log(`\n✓ Álbum "${TITLE}" (${photos.length} fotos) → /es/portafolio/${SLUG}`);
console.log(`  categoría: ${CATEGORY} · lugar: ${LOCATION || '—'} · fecha: ${DATE || '—'} · ${PUBLISHED ? 'publicado' : 'borrador'}`);
