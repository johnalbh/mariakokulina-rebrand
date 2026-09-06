// Genera el tamaño INTERMEDIO (960 px) que faltaba en los álbumes ya importados.
//
// La rejilla de un álbum muestra las fotos en cuadros de ~305 px, que en una
// pantalla 2× piden ~610 px reales. Con solo la miniatura de 480 px y la vista de
// 1600 px, el navegador elegía la miniatura y la ampliaba: por eso se veían
// blandas. Este paso escribe `<foto>-mid.jpg` a partir del archivo de 1600 px y
// añade el campo `mid` a `src/data/albums.json`.
//
// Solo para el almacén local. Con Supabase, reimporta el álbum o vuelve a subir
// las fotos desde /admin: ambos caminos ya generan el intermedio.
//
//   node scripts/gen-album-mid.mjs [--force]
import sharp from 'sharp';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const MID = 960;
const JSON_PATH = 'src/data/albums.json';
const FORCE = process.argv.includes('--force');

if (!existsSync(JSON_PATH)) { console.error(`No existe ${JSON_PATH}`); process.exit(1); }
const albums = JSON.parse(readFileSync(JSON_PATH, 'utf8'));

let written = 0, skipped = 0, missing = 0;
for (const album of albums) {
  for (const photo of album.photos) {
    // Las fotos de demo viven en /photos/portfolio/ y no se tocan.
    if (!photo.src?.startsWith('/photos/albums/')) { skipped++; continue; }
    const midUrl = photo.src.replace(/\.jpg$/i, '-mid.jpg');
    const midFile = join('public', midUrl);
    if (!FORCE && photo.mid && existsSync(midFile)) { skipped++; continue; }

    const largeFile = join('public', photo.src);
    if (!existsSync(largeFile)) { console.warn(`  ! falta ${photo.src}`); missing++; continue; }

    await sharp(largeFile)
      .resize({ width: MID, height: MID, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 80, mozjpeg: true, progressive: true })
      .toFile(midFile);
    photo.mid = midUrl;
    written++;
    if (written % 50 === 0) console.log(`  ✓ ${written}`);
  }
}

writeFileSync(JSON_PATH, JSON.stringify(albums, null, 2));
console.log(`\n✓ ${written} intermedios de ${MID} px · ${skipped} ya estaban o son de demo${missing ? ` · ${missing} sin original` : ''}`);
console.log(`  ${JSON_PATH} actualizado`);
