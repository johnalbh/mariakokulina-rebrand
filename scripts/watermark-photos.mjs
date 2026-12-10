// Firma (marca de agua discreta) la versión grande de las fotos ya publicadas en el almacén local:
// el `src` de cada foto de src/data/albums.json (public/photos/albums/<slug>/<id>.jpg). Las versiones
// intermedia (-mid) y miniatura (-thumb) no se tocan. Las fotos nuevas ya salen firmadas del panel
// (src/lib/albums/images.ts) y de scripts/import-album.mjs; esto es para las anteriores.
//
//   node scripts/watermark-photos.mjs [--dry-run]
//
// · Idempotente: las fotos ya firmadas (marca en el EXIF) se saltan; se puede repetir.
// · Reescribe los archivos en su sitio (los originales siguen en el historial de git).
// · Solo almacén local: las fotos que ya están en Supabase (URL http) se saltan.
// Las funciones exportadas no dependen de src/data/albums.json (las prueba tests/unit/albums/watermark.test.ts).
import { readFileSync, writeFileSync, renameSync, existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isStamped, stamp } from '../src/lib/albums/watermark.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
/** Fotos firmadas a la vez (sharp ya usa varios hilos por foto). */
const PARALLEL = 4;
const PROGRESS_EVERY = 50;
const isRemote = (url) => /^https?:\/\//.test(url);

/** Archivo en disco de la versión grande de cada foto local (sin repetir). */
export function largePhotoFiles(albums, root = ROOT) {
  const files = albums.flatMap((a) => a.photos.map((p) => p.src)).filter((src) => src && !isRemote(src));
  return [...new Set(files)].map((src) => join(root, 'public', src));
}

/**
 * Firma cada archivo que aún no lo esté. Con dryRun solo cuenta. Escribe en un temporal y lo renombra:
 * si se corta a medias, ninguna foto queda a medio escribir.
 * Devuelve { stamped, skipped, missing }.
 */
export async function stampFiles(files, { dryRun = false, onProgress = () => {} } = {}) {
  const result = { stamped: 0, skipped: 0, missing: 0 };
  let next = 0;
  let done = 0;
  const work = async () => {
    while (next < files.length) {
      const file = files[next++];
      if (!existsSync(file)) {
        result.missing++;
      } else {
        const input = readFileSync(file);
        if (await isStamped(input)) {
          result.skipped++;
        } else {
          if (!dryRun) {
            const tmp = `${file}.tmp`;
            writeFileSync(tmp, await stamp(input));
            renameSync(tmp, file);
          }
          result.stamped++;
        }
      }
      onProgress(++done, files.length);
    }
  };
  await Promise.all(Array.from({ length: Math.min(PARALLEL, files.length) }, work));
  return result;
}

async function main(argv) {
  const dryRun = argv.includes('--dry-run');
  const albums = JSON.parse(readFileSync(join(ROOT, 'src/data/albums.json'), 'utf8'));
  const files = largePhotoFiles(albums);
  console.log(`${files.length} fotos grandes en ${albums.length} álbumes${dryRun ? ' (simulación: no se escribe nada)' : ''}`);
  const result = await stampFiles(files, {
    dryRun,
    onProgress: (done, total) => { if (done % PROGRESS_EVERY === 0) console.log(`  ${done}/${total}`); },
  });
  console.log(`${dryRun ? 'Se firmarían' : 'Firmadas'}: ${result.stamped} · ya firmadas: ${result.skipped} · no encontradas: ${result.missing}`);
  if (result.missing) process.exitCode = 1;
}

const isCli = Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) await main(process.argv.slice(2));
