// Sube los álbumes del almacén local (src/data/albums.json + public/photos/…) a Supabase,
// para que el panel /admin funcione en producción (en Vercel el disco es de solo lectura).
//
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/migrate-albums-to-supabase.mjs [--dry-run]
//
// · Antes: ejecutar una vez supabase/migrations/20260906120000_albums.sql (tabla + bucket `albums`).
// · Idempotente: se puede repetir (sobrescribe los mismos archivos y filas).
// · No borra nada del repo. Cuando la web en producción lea de Supabase, public/photos/albums/
//   puede eliminarse del repo (sigue en el historial de git).
// Las funciones exportadas reciben el cliente de Supabase: los tests usan uno falso.
import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BUCKET = 'albums';
/** Subidas simultáneas. */
export const PARALLEL = 6;
/** Campo de la foto → sufijo del archivo en el bucket. */
const VARIANTS = [['src', ''], ['mid', '-mid'], ['thumb', '-thumb']];
const PROGRESS_EVERY = 50;
const isRemote = (url) => /^https?:\/\//.test(url);

/** Un archivo por versión de cada foto que aún está en local (las URLs http ya están en Supabase). */
export function planUploads(albums, root = '.') {
  const jobs = [];
  for (const album of albums) {
    for (const photo of album.photos) {
      for (const [key, suffix] of VARIANTS) {
        const url = photo[key];
        if (!url || isRemote(url)) continue;
        jobs.push({ album, photo, key, local: join(root, 'public', url), path: `${album.slug}/${photo.id}${suffix}.jpg` });
      }
    }
  }
  return jobs;
}

/** Ejecuta `fn` sobre cada elemento con `parallel` a la vez; el primer error lo detiene todo. */
export async function runPool(items, parallel, fn) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next++];
      await fn(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, items.length) }, worker));
}

/** Mensaje si falta la tabla o el bucket (la migración SQL sin ejecutar); null si todo está. */
export async function checkSchema(supa) {
  const { error } = await supa.from('albums').select('id').limit(1);
  if (error) return `La tabla \`albums\` no existe todavía: ejecuta supabase/migrations/20260906120000_albums.sql. ${error.message}`;
  const { error: bErr } = await supa.storage.getBucket(BUCKET);
  if (bErr) return `El bucket \`albums\` no existe todavía: ejecuta la migración SQL. ${bErr.message}`;
  return null;
}

/** Sube los archivos (y apunta cada foto a su URL pública) y guarda cada álbum en la tabla. */
export async function migrate(albums, jobs, supa, { log = console.log, readFile = readFileSync, parallel = PARALLEL } = {}) {
  let done = 0;
  await runPool(jobs, parallel, async (j) => {
    const { error } = await supa.storage.from(BUCKET).upload(j.path, readFile(j.local), { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
    if (error) throw new Error(`${j.path}: ${error.message}`);
    j.photo[j.key] = supa.storage.from(BUCKET).getPublicUrl(j.path).data.publicUrl;
    if (++done % PROGRESS_EVERY === 0 || done === jobs.length) log(`  ${done} / ${jobs.length}`);
  });

  for (const a of albums) {
    a.updatedAt = a.updatedAt || new Date().toISOString();
    const { error } = await supa.from('albums').upsert(
      { id: a.id, slug: a.slug, sort: a.sort, published: a.published, data: a, updated_at: a.updatedAt },
      { onConflict: 'id' },
    );
    if (error) throw new Error(`${a.slug}: ${error.message}`);
    log(`✓ ${a.slug} (${a.photos.length} fotos)`);
  }
}

async function main(argv) {
  const dry = argv.includes('--dry-run');
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (cópialas de Supabase → Project Settings → API).');
    process.exit(1);
  }
  const { createClient } = await import('@supabase/supabase-js');
  const supa = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

  const albums = JSON.parse(readFileSync('src/data/albums.json', 'utf8'));
  const jobs = planUploads(albums);
  const missing = jobs.filter((j) => !existsSync(j.local));
  if (missing.length) {
    console.error(`Faltan ${missing.length} archivos locales, p. ej. ${missing[0].local}`);
    process.exit(1);
  }
  const photos = albums.reduce((n, a) => n + a.photos.length, 0);
  console.log(`${albums.length} álbumes · ${photos} fotos · ${jobs.length} archivos por subir${dry ? ' (simulación)' : ''}`);
  if (dry) process.exit(0);

  // Comprobar que la migración SQL está aplicada antes de subir cientos de fotos
  const problem = await checkSchema(supa);
  if (problem) { console.error(problem); process.exit(1); }

  await migrate(albums, jobs, supa);
  console.log('Listo. Añade SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel y vuelve a desplegar.');
}

// Solo se ejecuta como comando, no al importarlo desde los tests.
const isCli = Boolean(process.argv[1]) && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isCli) await main(process.argv.slice(2));
