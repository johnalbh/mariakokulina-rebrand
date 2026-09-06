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

// Brand palette — light (default, warm ivory→blush) + dark (hero only, white text overlay)
const GOLD = '#BF9060', GOLD2 = '#D4AE82', ROSE = '#A86A5E', WARM = '#6B665F', SOFT = '#9A938B', IVORY = '#9A8878', INK = '#20201D';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Target colour grade — the warm-film look EVERY real photo should hit (consistency = the brand).
// highlights(cream) → skin → warm mid → muted olive → warm brown → soft shadow
const GRADE = ['#F4EBDD', '#E7C7A4', '#C9A988', '#9A8E72', '#6E5A46', '#3A322A'];
const GRADE_NOTE = 'warm film · soft contrast · ivory · natural skin · no cold blues';

function svg({ w, h, cat, sub, note, file, dark }) {
  const cx = w / 2;
  const k = Math.min(w, h);
  const bg = dark
    ? `<rect width="${w}" height="${h}" fill="${INK}"/>`
    : `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBFAF7"/><stop offset="1" stop-color="#F0E6E1"/></linearGradient></defs><rect width="${w}" height="${h}" fill="url(#g)"/>`;
  const cWord = dark ? IVORY : GOLD;
  const cCat = dark ? GOLD2 : ROSE;
  const cSub = dark ? IVORY : WARM;
  // exact dimensions + max web file weight (keeps the site fast)
  const ext = String(file).toLowerCase().endsWith('.png') ? 'PNG' : 'JPG';
  const maxkb = Math.round((w * h) / 1e6 * 150 / 50) * 50;
  // colour-grade swatch strip
  const sw = k * 0.072, sh = k * 0.05, gap = k * 0.014;
  const total = GRADE.length * sw + (GRADE.length - 1) * gap;
  const x0 = cx - total / 2;
  const swY = h * 0.715;
  const swatches = GRADE.map((c, i) =>
    `<rect x="${(x0 + i * (sw + gap)).toFixed(1)}" y="${swY.toFixed(1)}" width="${sw.toFixed(1)}" height="${sh.toFixed(1)}" rx="${(k * 0.004).toFixed(1)}" fill="${c}" stroke="rgba(0,0,0,0.10)" stroke-width="1"/>`
  ).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  ${bg}
  <rect x="${k * 0.035}" y="${k * 0.035}" width="${w - k * 0.07}" height="${h - k * 0.07}" fill="none" stroke="${GOLD}" stroke-width="${Math.max(2, k * 0.004)}" stroke-dasharray="${k * 0.022} ${k * 0.018}"/>
  <text x="${cx}" y="${h * 0.36}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="${k * 0.046}" fill="${cWord}">Mariia Kokulina</text>
  <text x="${cx}" y="${h * 0.465}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-weight="600" font-size="${k * 0.10}" fill="${cCat}">${esc(cat)}</text>
  <text x="${cx}" y="${h * 0.545}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.034}" letter-spacing="2" fill="${cSub}">${esc(sub)}</text>
  <text x="${cx}" y="${h * 0.60}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.029}" fill="${SOFT}">${esc(note)}</text>
  <text x="${cx}" y="${h * 0.685}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.025}" letter-spacing="3" fill="${cCat}">TARGET COLOR GRADE</text>
  ${swatches}
  <text x="${cx}" y="${(swY + sh + k * 0.05).toFixed(1)}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.026}" fill="${cSub}">${GRADE_NOTE}</text>
  <text x="${cx}" y="${h * 0.86}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.032}" letter-spacing="1" fill="${cWord}">${w} × ${h} px · ${ext} · max ${maxkb} KB</text>
  <text x="${cx}" y="${h - k * 0.05}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${k * 0.026}" fill="${SOFT}">replace with: ${esc(file)}</text>
</svg>`;
}

// dir, file, width, height, category, sub(orientation), note(brief)
const slots = [
  // ── Main site / portfolio ──
  { dir: PORT, file: 'w2.jpg',        w: 2400, h: 1350, dark: true, cat: 'MAIN PHOTO', sub: 'Hero · horizontal 16:9', note: 'the strongest image on the site (also og:image)' },
  { dir: PORT, file: 'portrait1.jpg', w: 1200, h: 1600, cat: 'MARIA — PORTRAIT', sub: 'Vertical 3:4',       note: 'Mariia looking at camera — About section' },
  { dir: PORT, file: 'w5.jpg',        w: 1600, h: 2000, cat: 'WEDDING',  sub: 'Vertical 4:5',               note: 'ceremony / the couple' },
  { dir: PORT, file: 'w1.jpg',        w: 1600, h: 2000, cat: 'WEDDING',  sub: 'Vertical 4:5',               note: 'wedding on the Costa del Sol' },
  { dir: PORT, file: 'couple1.jpg',   w: 1600, h: 2000, cat: 'COUPLE',   sub: 'Vertical 4:5',               note: 'love story / sunset' },
  { dir: PORT, file: 'w7.jpg',        w: 1600, h: 2000, cat: 'COUPLE',   sub: 'Vertical 4:5',               note: 'couple / beach' },
  { dir: PORT, file: 'family2.jpg',   w: 1600, h: 2000, cat: 'FAMILY',   sub: 'Vertical 4:5',               note: 'natural family moment' },
  { dir: PORT, file: 'family1.jpg',   w: 1600, h: 2000, cat: 'FAMILY',   sub: 'Vertical 4:5',               note: 'family / portrait' },
  { dir: PORT, file: 'w6.jpg',        w: 1600, h: 2000, cat: 'FAMILY',   sub: 'Vertical 4:5',               note: 'family outdoors / Mijas' },
  { dir: PORT, file: 'w4.jpg',        w: 1600, h: 2000, cat: 'BRAND',    sub: 'Vertical 4:5',               note: 'personal brand / branding' },
  { dir: PORT, file: 'w3.jpg',        w: 1600, h: 2000, cat: 'PORTRAIT', sub: 'Vertical 4:5',               note: 'editorial portrait / bride' },
  { dir: PORT, file: 'portrait2.jpg', w: 1600, h: 2000, cat: 'PORTRAIT', sub: 'Vertical 4:5',               note: 'editorial portrait' },
  // ── Retreat / course page (RU) ──
  { dir: RETREAT, file: 'img1-main.jpg', w: 1600, h: 2000, cat: 'RETREAT', sub: 'Vertical 4:5', note: 'main retreat image' },
  { dir: RETREAT, file: 'img2.png',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'before/after or editing example' },
  { dir: RETREAT, file: 'img3.jpg',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'colour & editing' },
  { dir: RETREAT, file: 'img4.jpg',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'style & brand' },
  { dir: RETREAT, file: 'img5.jpg',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'practice / portfolio' },
  { dir: RETREAT, file: 'img6.png',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'work example' },
  { dir: RETREAT, file: 'img7.jpg',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'work example' },
  { dir: RETREAT, file: 'img8.png',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'work example' },
  { dir: RETREAT, file: 'img9.jpg',  w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'work example' },
  { dir: RETREAT, file: 'img10.jpg', w: 1600, h: 1200, cat: 'RETREAT', sub: 'Horizontal 4:3', note: 'work example' },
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
