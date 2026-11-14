// Sube los álbumes del almacén local (src/data/albums.json + public/photos/…) a Supabase,
// para que el panel /admin funcione en producción (en Vercel el disco es de solo lectura).
//
//   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… node scripts/migrate-albums-to-supabase.mjs [--dry-run]
//
// · Antes: ejecutar una vez supabase/migrations/20260906120000_albums.sql (tabla + bucket `albums`).
// · Idempotente: se puede repetir (sobrescribe los mismos archivos y filas).
// · No borra nada del repo. Cuando la web en producción lea de Supabase, public/photos/albums/
//   puede eliminarse del repo (sigue en el historial de git).
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const DRY = process.argv.includes('--dry-run');
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!URL_ || !KEY) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (cópialas de Supabase → Project Settings → API).');
  process.exit(1);
}
const supa = createClient(URL_, KEY, { auth: { persistSession: false } });
const BUCKET = 'albums';
const PARALLEL = 6;

const albums = JSON.parse(readFileSync('src/data/albums.json', 'utf8'));
const jobs = [];
for (const a of albums) {
  for (const p of a.photos) {
    for (const [key, suffix] of [['src', ''], ['mid', '-mid'], ['thumb', '-thumb']]) {
      const url = p[key];
      if (!url || /^https?:\/\//.test(url)) continue; // ya está en Supabase
      jobs.push({ album: a, photo: p, key, local: join('public', url), path: `${a.slug}/${p.id}${suffix}.jpg` });
    }
  }
}
const missing = jobs.filter((j) => !existsSync(j.local));
if (missing.length) {
  console.error(`Faltan ${missing.length} archivos locales, p. ej. ${missing[0].local}`);
  process.exit(1);
}
const photos = albums.reduce((n, a) => n + a.photos.length, 0);
console.log(`${albums.length} álbumes · ${photos} fotos · ${jobs.length} archivos por subir${DRY ? ' (simulación)' : ''}`);
if (DRY) process.exit(0);

// Comprobar que la migración SQL está aplicada antes de subir 600 fotos
{
  const { error } = await supa.from('albums').select('id').limit(1);
  if (error) { console.error('La tabla `albums` no existe todavía: ejecuta supabase/migrations/20260906120000_albums.sql.', error.message); process.exit(1); }
  const { error: bErr } = await supa.storage.getBucket(BUCKET);
  if (bErr) { console.error('El bucket `albums` no existe todavía: ejecuta la migración SQL.', bErr.message); process.exit(1); }
}

let next = 0, done = 0;
const worker = async () => {
  while (next < jobs.length) {
    const j = jobs[next++];
    const { error } = await supa.storage.from(BUCKET).upload(j.path, readFileSync(j.local), { contentType: 'image/jpeg', upsert: true, cacheControl: '31536000' });
    if (error) throw new Error(`${j.path}: ${error.message}`);
    j.photo[j.key] = supa.storage.from(BUCKET).getPublicUrl(j.path).data.publicUrl;
    if (++done % 50 === 0 || done === jobs.length) console.log(`  ${done} / ${jobs.length}`);
  }
};
await Promise.all(Array.from({ length: PARALLEL }, worker));

for (const a of albums) {
  a.updatedAt = a.updatedAt || new Date().toISOString();
  const { error } = await supa.from('albums').upsert(
    { id: a.id, slug: a.slug, sort: a.sort, published: a.published, data: a, updated_at: a.updatedAt },
    { onConflict: 'id' },
  );
  if (error) throw new Error(`${a.slug}: ${error.message}`);
  console.log(`✓ ${a.slug} (${a.photos.length} fotos)`);
}
console.log('Listo. Añade SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en Vercel y vuelve a desplegar.');
