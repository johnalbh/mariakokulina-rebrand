// Genera, para cada foto del sitio:
//   1. una variante responsive para móvil (portfolio/about → 800w · hero → 1200w)
//   2. un placeholder difuminado en base64 (LQIP) → src/data/lqip.json
// Ejecutar SIEMPRE tras reemplazar cualquier foto:  node scripts/gen-derivatives.mjs
import sharp from 'sharp';
import { readdirSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, parse } from 'node:path';

const PHOTOS = 'public/photos';
const OUT_JSON = 'src/data/lqip.json';

// carpeta → ancho de la variante móvil (null = solo LQIP, sin variante)
const SECTIONS = [
  { dir: 'portfolio', width: 800, quality: 74 },
  { dir: 'hero', width: null, quality: 72 }, // paneles ya son 800w → solo LQIP
  { dir: 'about', width: 800, quality: 76 },
];

const isDerivative = (name) => /-(800|1200)\.(jpe?g|png|webp)$/i.test(name);
const isSource = (name) => /\.(jpe?g|png)$/i.test(name) && !isDerivative(name);

const lqip = {};

for (const { dir, width, quality } of SECTIONS) {
  const abs = join(PHOTOS, dir);
  for (const file of readdirSync(abs).filter(isSource)) {
    const src = join(abs, file);
    const { name, ext } = parse(file);

    if (width) {
      await sharp(src)
        .resize({ width, withoutEnlargement: true })
        .jpeg({ quality, progressive: true, mozjpeg: true })
        .toFile(join(abs, `${name}-${width}${ext === '.png' ? '.jpg' : ext}`));
    }

    const buf = await sharp(src)
      .resize({ width: 20 })
      .blur(1.2)
      .jpeg({ quality: 45 })
      .toBuffer();
    lqip[`${dir}/${file}`] = `data:image/jpeg;base64,${buf.toString('base64')}`;
  }
  console.log(`✓ ${dir}/ — variantes ${width}w + LQIP`);
}

mkdirSync('src/data', { recursive: true });
writeFileSync(OUT_JSON, JSON.stringify(lqip, null, 1));
console.log(`✓ ${OUT_JSON} — ${Object.keys(lqip).length} placeholders`);
