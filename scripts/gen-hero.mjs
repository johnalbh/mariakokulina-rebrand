// Genera los 5 FOTOGRAMAS VERTICALES del hero filmstrip (800×1200, crop de atención,
// grading por foto) y el retrato del About, desde los originales en hero-src/.
//
//   p-1-portrait      my picter.jpg     · color natural (retrato cálido junto al mar)
//   p-2-wedding       DSC06363.jpg      · color natural, punch suave
//   p-3-couple        main 2.jpg        · B&N con tinte film cálido (marca "luz cálida")
//   p-4-family-beach  (ex hero-4.jpg)   · natural cálido
//   p-5-family-walk   DSC02176.jpg      · color natural
//
// Re-ejecutar tras cambiar originales:  node scripts/gen-hero.mjs
// (después: node scripts/gen-derivatives.mjs para los placeholders LQIP)
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const SRC = 'hero-src', OUT = 'public/photos/hero';
const PW = 800, PH = 1200; // fotograma vertical 2:3
mkdirSync(OUT, { recursive: true });

const items = [
  { name: '1-portrait',     q: 80, grade: g => g.sharpen({ sigma: 0.6 }) },
  { name: '2-wedding',      q: 78, grade: g => g.modulate({ saturation: 1.04 }).linear(1.05, -6).sharpen({ sigma: 0.6 }) },
  { name: '3-couple',       q: 78, grade: g => g.modulate({ brightness: 1.02 }).linear(1.05, -6).tint({ r: 246, g: 229, b: 206 }).sharpen({ sigma: 0.6 }) },
  { name: '4-family-beach', q: 78, grade: g => g.sharpen({ sigma: 0.7 }) },
  { name: '5-family-walk',  q: 78, grade: g => g.modulate({ saturation: 1.03 }).linear(1.04, -5).sharpen({ sigma: 0.6 }) },
];

for (const it of items) {
  const img = sharp(`${SRC}/${it.name}.jpg`).rotate()
    .resize(PW, PH, { fit: 'cover', position: sharp.strategy.attention });
  await it.grade(img).jpeg({ quality: it.q, mozjpeg: true, progressive: true }).toFile(`${OUT}/p-${it.name}.jpg`);
  console.log(`  ✓ p-${it.name}.jpg`);
}

// ── About — retrato de Maria con cámara (1:1), color natural ──
// Recorte manual del original 4480×6720: cuadrado centrado en cara + cámara.
// El crop centrado dejaba ~35% de cielo arriba y un alto exagerado.
await sharp(`${SRC}/about-maria.jpg`).rotate()
  .extract({ left: 400, top: 1590, width: 3800, height: 3800 })
  .resize(1200, 1200)
  .sharpen({ sigma: 0.6 })
  .jpeg({ quality: 84, mozjpeg: true, progressive: true })
  .toFile('public/photos/about/maria.jpg');
console.log('  ✓ about/maria.jpg (about · natural colour)');

console.log(`\nDone → ${OUT}/p-*.jpg + about/maria.jpg`);
