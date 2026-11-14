// CRUD de álbumes para el panel escondido. Requiere el token de /api/admin/login.
import type { APIRoute } from 'astro';
import { verify, bearer } from '../../../lib/albums/auth';
import { listAlbums, saveAlbum, deleteAlbum, removePhotoFiles, canWrite } from '../../../lib/albums/store';
import { CATEGORIES, slugify, type Album } from '../../../lib/albums/types';
import { json } from '../../../lib/http';
import { LANGS } from '../../../i18n';

export const prerender = false;
const denied = () => json({ error: 'No autorizado' }, 401);

/** Textos SEO por idioma: solo es/en/uk, recortados y con un tope razonable. */
const langTexts = (v: unknown) => {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  return Object.fromEntries(LANGS.map((l) => [l, String(o[l] ?? '').trim().slice(0, 300)]));
};

export const GET: APIRoute = async ({ request }) => {
  if (!verify(bearer(request))) return denied();
  return json({ albums: await listAlbums() });
};

export const POST: APIRoute = async ({ request }) => {
  if (!verify(bearer(request))) return denied();
  if (!canWrite()) return json({ error: 'El almacén es de solo lectura aquí: configura Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).' }, 503);
  try {
    const body = (await request.json()) as { album: Partial<Album> };
    const a = body.album ?? {};
    const all = await listAlbums();
    const existing = a.id ? all.find((x) => x.id === a.id) : undefined;
    const title = String(a.title ?? '').trim();
    if (!title) return json({ error: 'El álbum necesita un título' }, 400);
    let slug = slugify(String(a.slug || title));
    if (all.some((x) => x.slug === slug && x.id !== a.id)) slug = `${slug}-${Date.now().toString(36).slice(-4)}`;
    const album: Album = {
      id: existing?.id ?? a.id ?? crypto.randomUUID(),
      slug,
      title,
      category: CATEGORIES.includes(a.category as never) ? (a.category as Album['category']) : 'wedding',
      location: String(a.location ?? '').trim(),
      date: String(a.date ?? '').trim(),
      coverId: a.coverId ?? existing?.coverId ?? null,
      published: Boolean(a.published),
      sort: Number.isFinite(a.sort) ? Number(a.sort) : existing?.sort ?? all.length,
      photos: Array.isArray(a.photos) ? a.photos : existing?.photos ?? [],
      i18n: {
        en: { title: String(a.i18n?.en?.title ?? '').trim(), location: String(a.i18n?.en?.location ?? '').trim(), date: String(a.i18n?.en?.date ?? '').trim() },
        uk: { title: String(a.i18n?.uk?.title ?? '').trim(), location: String(a.i18n?.uk?.location ?? '').trim(), date: String(a.i18n?.uk?.date ?? '').trim() },
      },
      seo: { title: langTexts(a.seo?.title), description: langTexts(a.seo?.description) },
      updatedAt: new Date().toISOString(),
    };
    // fotos que ya no están → borrar archivos
    if (existing) {
      const keep = new Set(album.photos.map((p) => p.id));
      for (const p of existing.photos) if (!keep.has(p.id)) await removePhotoFiles(p);
    }
    if (album.coverId && !album.photos.some((p) => p.id === album.coverId)) album.coverId = album.photos[0]?.id ?? null;
    return json({ album: await saveAlbum(album) });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
};

export const DELETE: APIRoute = async ({ request, url }) => {
  if (!verify(bearer(request))) return denied();
  if (!canWrite()) return json({ error: 'Almacén de solo lectura: configura Supabase.' }, 503);
  const id = url.searchParams.get('id');
  if (!id) return json({ error: 'Falta id' }, 400);
  try { await deleteAlbum(id); return json({ ok: true }); } catch (e) { return json({ error: (e as Error).message }, 500); }
};
