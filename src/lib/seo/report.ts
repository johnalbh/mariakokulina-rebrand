// Informe SEO de todo el sitio para /admin/seo: cada página indexable × idioma con su resultado
// de Google, las comprobaciones, una nota y dónde editarla. Lo sirve /api/admin/seo.
import { LANGS, type Lang } from '../../i18n';
import { cities } from '../cms';
import { listAlbums } from '../albums/store';
import { cover, type Album } from '../albums/types';
import { albumChecks, albumFocus, albumPath, albumSnippet } from './album';
import { bookingSeo, citySeo, homeSeo, weddingsSeo, type PageSeo } from './pages';
import { checkSnippet, norm, snippetScore, type Check, type Source } from './snippet';
import { pageUrl } from './urls';

export interface SeoLangReport {
  url: string;
  title: string;
  description: string;
  titleSource: Source;
  descriptionSource: Source;
  checks: Check[];
  score: number;
}

export interface SeoPageReport {
  key: string;
  kind: 'page' | 'city' | 'album';
  label: string;
  /** Dónde se cambia: Keystatic (textos de páginas) o el editor de álbumes. */
  editUrl: string;
  editIn: 'keystatic' | 'admin';
  /** Álbum sin publicar: no está en Google, no cuenta en la nota. */
  draft?: boolean;
  image?: string;
  langs: Record<Lang, SeoLangReport>;
}

export interface SeoReport { generatedAt: string; pages: SeoPageReport[] }

// Keystatic en GitHub / Cloud abre las rutas bajo /keystatic/branch/<rama>/…
const remote = import.meta.env.PUBLIC_KEYSTATIC_CLOUD_PROJECT || import.meta.env.PUBLIC_KEYSTATIC_GITHUB_REPO;
const KS = remote ? `/keystatic/branch/${encodeURIComponent(import.meta.env.PUBLIC_KEYSTATIC_BRANCH || 'master')}` : '/keystatic';

const langReport = (lang: Lang, seo: PageSeo & { extra?: Check[] }): SeoLangReport => {
  const checks = [...checkSnippet(seo, { focus: seo.focus }), ...(seo.extra ?? [])];
  return {
    url: pageUrl(lang, seo.path),
    title: seo.title,
    description: seo.description,
    titleSource: seo.titleSource,
    descriptionSource: seo.descriptionSource,
    checks,
    score: snippetScore(checks),
  };
};

const perLang = (seoFor: (lang: Lang) => PageSeo & { extra?: Check[] }) =>
  Object.fromEntries(LANGS.map((lang) => [lang, langReport(lang, seoFor(lang))])) as Record<Lang, SeoLangReport>;

const albumSeo = (a: Album) => (lang: Lang) => ({ ...albumSnippet(a, lang), path: albumPath(a), focus: albumFocus(a, lang), extra: albumChecks(a, lang) });

/** Avisa de títulos o descripciones repetidos entre páginas publicadas del mismo idioma. */
function markDuplicates(pages: SeoPageReport[]) {
  for (const lang of LANGS) {
    for (const field of ['title', 'description'] as const) {
      const seen = new Map<string, SeoPageReport[]>();
      for (const p of pages) {
        const text = p.langs[lang][field];
        if (p.draft || !text) continue;
        const k = norm(text);
        seen.set(k, [...(seen.get(k) ?? []), p]);
      }
      for (const group of seen.values()) {
        if (group.length < 2) continue;
        for (const p of group) {
          const others = group.filter((o) => o !== p).map((o) => `«${o.label}»`).join(', ');
          const r = p.langs[lang];
          r.checks.push({ level: 'warn', text: `${field === 'title' ? 'Mismo título' : 'Misma descripción'} que ${others}: Google no sabrá cuál enseñar. Hazlos distintos.` });
          r.score = snippetScore(r.checks);
        }
      }
    }
  }
}

export async function buildSeoReport(): Promise<SeoReport> {
  const pages: SeoPageReport[] = [
    { key: 'home', kind: 'page', label: 'Inicio', editUrl: `${KS}/singleton/home`, editIn: 'keystatic', langs: perLang(homeSeo) },
    { key: 'weddings', kind: 'page', label: 'Bodas', editUrl: `${KS}/singleton/weddings`, editIn: 'keystatic', langs: perLang(weddingsSeo) },
    { key: 'booking', kind: 'page', label: 'Reservar sesión', editUrl: `${KS}/singleton/seo`, editIn: 'keystatic', langs: perLang(bookingSeo) },
    ...cities.map((c): SeoPageReport => ({
      key: `city:${c.slug}`,
      kind: 'city',
      label: `Ciudad · ${c.name}`,
      editUrl: `${KS}/collection/cities/item/${encodeURIComponent(c.slug)}`,
      editIn: 'keystatic',
      langs: perLang((lang) => citySeo(c, lang)),
    })),
  ];

  let albums: Album[] = [];
  try { albums = await listAlbums(); } catch (e) { console.error('[seo] no se pudieron leer los álbumes', e); }
  for (const a of albums) {
    pages.push({
      key: `album:${a.id}`,
      kind: 'album',
      label: `Álbum · ${a.title}`,
      editUrl: `/admin?album=${encodeURIComponent(a.id)}`,
      editIn: 'admin',
      draft: !a.published || a.photos.length === 0,
      image: cover(a)?.thumb,
      langs: perLang(albumSeo(a)),
    });
  }

  markDuplicates(pages);
  return { generatedAt: new Date().toISOString(), pages };
}
