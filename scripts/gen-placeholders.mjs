// Generates labeled placeholder images IN PLACE of the current sample photos.
// Originals are backed up to .image-samples-backup/ first (non-destructive).
// Replace a placeholder simply by dropping a real photo with the SAME filename.
//   node scripts/gen-placeholders.mjs
import sharp from 'sharp';
import { mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';

const PORT = 'public/photos/portfolio';
const RETREAT = 'public/photos/retreat';
const BACKUP = '.image-samples-backup';

// Brand palette
const BG = '#1C1810', GOLD = '#BF9060', GOLD2 = '#D4AE82', IVORY = '#9A8878', MUTE = '#6f6354';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function svg({ w, h, cat, sub, note, file }) {
  const cx = w / 2;
  const k = Math.min(w, h);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect width="${w}" height="${h}" fill="${BG}"/>
  <rect x="${k * 0.035}" y="${k * 0.035}" width="${w - k * 0.07}" height="${h - k * 0.07}" fill="none" stroke="${GOLD}" stroke-width="${Math.max(2, k * 0.005)}" stroke-dasharray="${k * 0.022} ${k * 0.018}"/>
  <text x="${cx}" y="${h * 0.40}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="${k * 0.048}" fill="${IVORY}">Maria Kokulina</text>
  <text x="${cx}" y="${h * 0.505}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="600" font-size="${k * 0.105}" fill="${GOLD2}">${esc(cat)}</text>
  <text x="${cx}" y="${h * 0.585}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.036}" letter-spacing="2" fill="${IVORY}">${esc(sub)}</text>
  <text x="${cx}" y="${h * 0.64}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.03}" fill="${MUTE}">${esc(note)}</text>
  <text x="${cx}" y="${h - k * 0.07}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.028}" fill="${MUTE}">reemplazar por: ${esc(file)}</text>
</svg>`;
}

// dir, file, width, height, category, sub(orientation), note(brief)
const slots = [
  // ── Main site / portfolio ──
  { dir: PORT, file: 'w2.jpg',        w: 2400, h: 1350, cat: 'FOTO PRINCIPAL', sub: 'Hero · horizontal 16:9', note: 'la imagen mas fuerte del sitio (tambien og:image)' },
  { dir: PORT, file: 'portrait1.jpg', w: 1200, h: 1600, cat: 'RETRATO MARIA',  sub: 'Vertical 3:4',           note: 'Maria mirando a camara — seccion Sobre mi' },
  { dir: PORT, file: 'w5.jpg',        w: 1600, h: 2000, cat: 'BODA',           sub: 'Vertical 4:5',           note: 'ceremonia / pareja de novios' },
  { dir: PORT, file: 'w1.jpg',        w: 1600, h: 2000, cat: 'BODA',           sub: 'Vertical 4:5',           note: 'boda en la Costa del Sol' },
  { dir: PORT, file: 'couple1.jpg',   w: 1600, h: 2000, cat: 'PAREJA',         sub: 'Vertical 4:5',           note: 'love story / atardecer' },
  { dir: PORT, file: 'w7.jpg',        w: 1600, h: 2000, cat: 'PAREJA',         sub: 'Vertical 4:5',           note: 'pareja / playa' },
  { dir: PORT, file: 'family2.jpg',   w: 1600, h: 2000, cat: 'FAMILIA',        sub: 'Vertical 4:5',           note: 'momento familiar natural' },
  { dir: PORT, file: 'family1.jpg',   w: 1600, h: 2000, cat: 'FAMILIA',        sub: 'Vertical 4:5',           note: 'familia / retrato' },
  { dir: PORT, file: 'w6.jpg',        w: 1600, h: 2000, cat: 'FAMILIA',        sub: 'Vertical 4:5',           note: 'familia en Mijas / exterior' },
  { dir: PORT, file: 'w4.jpg',        w: 1600, h: 2000, cat: 'MARCA',          sub: 'Vertical 4:5',           note: 'marca personal / branding' },
  { dir: PORT, file: 'w3.jpg',        w: 1600, h: 2000, cat: 'RETRATO',        sub: 'Vertical 4:5',           note: 'retrato editorial / boda' },
  { dir: PORT, file: 'portrait2.jpg', w: 1600, h: 2000, cat: 'RETRATO',        sub: 'Vertical 4:5',           note: 'retrato editorial' },
  // ── Retreat / course page (RU) ──
  { dir: RETREAT, file: 'img1-main.jpg', w: 1600, h: 2000, cat: 'RETIRO', sub: 'Vertical 4:5', note: 'imagen principal del retiro de retoque' },
  { dir: RETREAT, file: 'img2.png',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'antes/despues o ejemplo de edicion' },
  { dir: RETREAT, file: 'img3.jpg',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'color y edicion' },
  { dir: RETREAT, file: 'img4.jpg',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'estilo y marca' },
  { dir: RETREAT, file: 'img5.jpg',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'practica / portfolio' },
  { dir: RETREAT, file: 'img6.png',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'ejemplo de trabajo' },
  { dir: RETREAT, file: 'img7.jpg',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'ejemplo de trabajo' },
  { dir: RETREAT, file: 'img8.png',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'ejemplo de trabajo' },
  { dir: RETREAT, file: 'img9.jpg',  w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'ejemplo de trabajo' },
  { dir: RETREAT, file: 'img10.jpg', w: 1600, h: 1200, cat: 'RETIRO', sub: 'Horizontal 4:3', note: 'ejemplo de trabajo' },
];

let made = 0, backed = 0;
for (const s of slots) {
  const path = join(s.dir, s.file);
  // backup original (once) if it exists
  const bpath = join(BACKUP, path);
  if (existsSync(path) && !existsSync(bpath)) {
    mkdirSync(dirname(bpath), { recursive: true });
    copyFileSync(path, bpath);
    backed++;
  }
  mkdirSync(s.dir, { recursive: true });
  const buf = Buffer.from(svg(s));
  const isPng = s.file.toLowerCase().endsWith('.png');
  const pipe = sharp(buf);
  await (isPng ? pipe.png() : pipe.jpeg({ quality: 82 })).toFile(path);
  made++;
  console.log(`  ✓ ${path}  (${s.w}x${s.h}, ${s.cat})`);
}
console.log(`\nDone: ${made} placeholders generated, ${backed} originals backed up to ${BACKUP}/`);
