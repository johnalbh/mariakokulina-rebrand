// Builds the hero slides (2400×1350, 16:9, optimized) from the originals in hero-src/.
// Originals are numbered for clear order; outputs keep the same name in public/photos/hero/.
//
//   1-portrait      my picter.jpg     · NATURAL colour kept (warm seaside portrait)
//   2-wedding       DSC06363.jpg      · vertical → faces band · natural colour, gentle punch
//   3-couple        main 2.jpg        · warm film tone over the B&W (matches "luz cálida")
//   4-family-beach  (ex hero-4.jpg)   · already 16:9, natural warm, upscaled to 2400
//   5-family-walk   DSC02176.jpg      · vertical → bodies band · natural colour
//
// Re-run any time:  node scripts/gen-hero.mjs
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = 'hero-src', OUT = 'public/photos/hero';
const W = 2400, H = 1350;
mkdirSync(OUT, { recursive: true });

// mode.cover = gravity for same-ratio/landscape crops · mode.band = vertical → 16:9
// strip starting at this fraction of the scaled height (0 = top, lower sky → bodies)
const items = [
  { name: '1-portrait',     mode: { cover: 'top' },    q: 84, grade: g => g.sharpen({ sigma: 0.6 }) },
  { name: '2-wedding',      mode: { band: 0.29 },      q: 82, grade: g => g.modulate({ saturation: 1.04 }).linear(1.05, -6).sharpen({ sigma: 0.6 }) },
  { name: '3-couple',       mode: { cover: 'centre' }, q: 82, grade: g => g.modulate({ brightness: 1.02 }).linear(1.05, -6).tint({ r: 246, g: 229, b: 206 }).sharpen({ sigma: 0.6 }) },
  { name: '4-family-beach', mode: { cover: 'centre' }, q: 82, grade: g => g.sharpen({ sigma: 0.7 }) },
  { name: '5-family-walk',  mode: { band: 0.45 },      q: 82, grade: g => g.modulate({ saturation: 1.03 }).linear(1.04, -5).sharpen({ sigma: 0.6 }) },
];

async function base(path, mode) {
  if (mode.cover) return sharp(path).rotate().resize(W, H, { fit: 'cover', position: mode.cover });
  const m = await sharp(path).rotate().metadata();
  const scaledH = Math.round(m.height * (W / m.width));
  const top = Math.max(0, Math.min(Math.round(scaledH * mode.band), scaledH - H));
  return sharp(path).rotate().resize({ width: W }).extract({ left: 0, top, width: W, height: H });
}

for (const it of items) {
  const img = await base(`${SRC}/${it.name}.jpg`, it.mode);
  await it.grade(img).jpeg({ quality: it.q, mozjpeg: true, progressive: true }).toFile(`${OUT}/${it.name}.jpg`);
  console.log(`  ✓ ${it.name}.jpg`);
}

// ── About — retrato de Maria con cámara (4:5), color natural ──
// Recorte manual de la banda inferior del original 4480×6720: el crop centrado
// dejaba ~35% de cielo/hojas arriba y Maria quedaba pequeña abajo.
await sharp(`${SRC}/about-maria.jpg`).rotate()
  .extract({ left: 400, top: 1590, width: 3800, height: 4750 })
  .resize(1200, 1500)
  .sharpen({ sigma: 0.6 })
  .jpeg({ quality: 84, mozjpeg: true, progressive: true })
  .toFile('public/photos/about/maria.jpg');
console.log('  ✓ about/maria.jpg (about · natural colour)');

console.log(`\nDone → ${OUT}/ + about-maria.jpg`);
