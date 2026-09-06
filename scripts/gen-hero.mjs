// Genera los 6 FOTOGRAMAS VERTICALES del hero (750×1000, proporción 3:4, recorte de
// atención) y el retrato del About, desde los originales en hero-src/.
//
// SIN GRADING: color natural tal cual sale del original (sin tintes, sin B&N, sin
// curvas). Solo redimensionado + un enfoque mínimo que compensa el remuestreo.
//
//   p-1-portrait      retrato junto al mar
//   p-2-wedding       boda
//   p-3-couple        pareja
//   p-4-family-beach  familia en la playa
//   p-5-family-walk   familia paseando
//   p-6-maria         Mariia con cámara (recorte 3:4 del retrato del About). Sustituir
//                     por una sexta foto real cuando la haya (hero-src/6-*.jpg).
//
// Re-ejecutar tras cambiar originales:  node scripts/gen-hero.mjs
// (después: node scripts/gen-derivatives.mjs para los placeholders LQIP)
import sharp from 'sharp';
import { mkdirSync, existsSync } from 'node:fs';

const SRC = 'hero-src', OUT = 'public/photos/hero';
const PW = 750, PH = 1000; // fotograma vertical 3:4 (como la referencia: 630×840)
mkdirSync(OUT, { recursive: true });

const items = [
  { name: '1-portrait' },
  { name: '2-wedding' },
  { name: '3-couple' },
  { name: '4-family-beach' },
  { name: '5-family-walk' },
  { name: '6-maria', src: existsSync(`${SRC}/6-maria.jpg`) ? '6-maria.jpg' : 'about-maria.jpg' },
];

for (const it of items) {
  await sharp(`${SRC}/${it.src ?? `${it.name}.jpg`}`).rotate()
    .resize(PW, PH, { fit: 'cover', position: sharp.strategy.attention })
    .sharpen({ sigma: 0.6 })
    .jpeg({ quality: 80, mozjpeg: true, progressive: true })
    .toFile(`${OUT}/p-${it.name}.jpg`);
  console.log(`  ✓ p-${it.name}.jpg`);
}

// ── Hero grande 16:9 (como el sitio actual): la foto del sombrero a sangre, con la zona
//    clara del cielo a la izquierda para la frase. Color natural, sin velo. ──
{
  const src = `${SRC}/1-portrait.jpg`;
  const meta = await sharp(src).rotate().metadata();
  const cropH = Math.round(meta.width * 9 / 16);
  const top = Math.max(0, Math.round((meta.height - cropH) * 0.35));
  for (const [w, name] of [[2000, 'hero-wide.jpg'], [1200, 'hero-wide-1200.jpg']]) {
    await sharp(src).rotate().extract({ left: 0, top, width: meta.width, height: cropH })
      .resize(w).sharpen({ sigma: 0.6 })
      .jpeg({ quality: 80, mozjpeg: true, progressive: true }).toFile(`${OUT}/${name}`);
    console.log(`  ✓ ${name}`);
  }
}

// ── About — retrato de Mariia con cámara (4:5 vertical), color natural ──
// Vertical y anclado arriba: la cara entera y el equipo a la vista.
await sharp(`${SRC}/about-maria.jpg`).rotate()
  .resize(1200, 1500, { fit: 'cover', position: 'top' })
  .sharpen({ sigma: 0.6 })
  .jpeg({ quality: 84, mozjpeg: true, progressive: true })
  .toFile('public/photos/about/maria.jpg');
console.log('  ✓ about/maria.jpg (about · natural colour)');

console.log(`\nDone → ${OUT}/p-*.jpg + about/maria.jpg`);
