// Página de álbum (src/pages/[lang]/portafolio/[slug].astro):
// · cada foto abre el visor en su posición; en pantallas táctiles, un doble toque la guarda en la preselección
//   del visitante con un corazón que late, como en Instagram (el toque simple abre el visor);
// · su ♡ la guarda o la quita sin abrir nada (src/scripts/selection/);
// · en el móvil, fotos grandes una debajo de otra (por defecto) o cuadrícula; se recuerda la vista elegida;
// · al bajar hasta el final se carga debajo el siguiente álbum publicado (GET /api/albums/[slug], molde
//   <template id="albumChapterTpl">), y así hasta verlos todos. La URL, el título de la pestaña y el selector
//   de idioma siguen al álbum que está a la vista.
import { photoSrcset } from '../lib/albums/types';
import { track } from './analytics';
import { openLightbox, type LightboxAlbum } from './lightbox';
import { markSeen } from './seen-albums';
import { photoItem, setStateText, toggleLike } from './selection/like';
import { getSelection, isSelected, subscribe } from './selection/store';

/** Datos de la página para el scroll infinito (<script id="albumFeedData">). */
interface FeedConfig {
  lang: string;
  /** Los demás álbumes publicados, empezando por el que va después de este. */
  next: string[];
  categories: Record<string, string>;
  labels: { album: string; photos: string; loading: string; seenAll: string };
}

interface ApiPhoto { src: string; thumb: string; mid?: string; w: number; h: number; alt: string }
/** Álbum tal como lo devuelve GET /api/albums/[slug] (src/pages/api/albums/[slug].ts). */
interface ApiAlbum { slug: string; title: string; pageTitle?: string; category: string; location: string; date: string; photos: ApiPhoto[] }

/** Un álbum pintado en la página: el de la URL o uno de los cargados debajo. */
interface Chapter { slug: string; pageTitle: string; album: LightboxAlbum; el: HTMLElement }

/** Dos toques en la misma foto dentro de este tiempo (ms) son un doble toque; uno solo abre el visor. */
const DOUBLE_TAP_MS = 280;
/** Duración del corazón que late sobre la foto (selection.css, sel-burst). */
const BURST_MS = 900;
/** El siguiente álbum se pide cuando el final de lo cargado está a esta distancia de la pantalla. */
const PREFETCH_MARGIN = '0px 0px 1600px 0px';
/** El álbum «a la vista» es el que cruza esta línea, a un 40 % de la altura de la pantalla. */
const CURRENT_LINE = '-40% 0px -59% 0px';
/** Vista elegida en el móvil: «feed» (fotos grandes) o «grid» (cuadrícula). */
const VIEW_KEY = 'mk-album-view';

function readJson<T>(id: string): T | null {
  try {
    return JSON.parse(document.getElementById(id)?.textContent ?? 'null') as T | null;
  } catch {
    return null;
  }
}
const pad = (n: number) => String(n).padStart(2, '0');
/** Pantalla táctil sin ratón (móvil, tableta). */
const touchOnly = () => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;
const canObserve = () => typeof IntersectionObserver === 'function';

const root = document.getElementById('albumFeed');
const chapters = new Map<Element, Chapter>();
const chapterOf = (el: Element) => {
  const section = el.closest('.album-chapter');
  return section ? chapters.get(section) : undefined;
};

// ── ♡ de la preselección ──

/** Cada ♡ de la página, marcado si su foto está en la preselección. */
function syncHearts() {
  if (!root) return;
  const saved = new Set(getSelection().items.map((it) => it.src));
  root.querySelectorAll<HTMLElement>('.album-heart').forEach((heart) => {
    const photo = chapterOf(heart)?.album.photos[Number(heart.dataset.i)];
    if (!photo) return;
    const on = saved.has(photo.src);
    heart.setAttribute('aria-pressed', String(on));
    heart.closest('.album-cell')?.classList.toggle('is-saved', on);
    heart.querySelectorAll<HTMLElement>('[data-on]').forEach((label) => setStateText(label, on));
  });
}

/** Corazón grande que late sobre la foto (el mismo dibujo que el del visor, #albLbBurst). */
function burst(photo: HTMLElement) {
  const heart = document.getElementById('albLbBurst')?.querySelector('svg');
  if (!heart) return;
  photo.querySelector('.album-burst')?.remove();
  const el = document.createElement('span');
  el.className = 'album-burst';
  el.setAttribute('aria-hidden', 'true');
  el.append(heart.cloneNode(true));
  photo.append(el);
  setTimeout(() => el.remove(), BURST_MS);
}

/** Doble toque: la guarda (nunca la quita, como en Instagram) y late el corazón; con la preselección llena, nada. */
function likeByDoubleTap(photo: HTMLElement, chapter: Chapter) {
  const p = chapter.album.photos[Number(photo.dataset.i)];
  if (!p) return;
  const item = photoItem(p, chapter.album.title);
  if (!isSelected(item.src) && !toggleLike(item)) return;
  burst(photo);
}

let pendingTap: { photo: HTMLElement; timer: number } | null = null;

/** Con ratón, el clic abre el visor. En táctil se espera un instante por si llega el segundo toque. */
function tapPhoto(photo: HTMLElement, chapter: Chapter) {
  const open = () => openLightbox(chapter.album, Number(photo.dataset.i));
  if (!touchOnly()) return open();
  if (pendingTap?.photo === photo) {
    clearTimeout(pendingTap.timer);
    pendingTap = null;
    return likeByDoubleTap(photo, chapter);
  }
  if (pendingTap) clearTimeout(pendingTap.timer);
  pendingTap = { photo, timer: window.setTimeout(() => { pendingTap = null; open(); }, DOUBLE_TAP_MS) };
}

root?.addEventListener('click', (e) => {
  const target = e.target as Element;
  const heart = target.closest<HTMLElement>('.album-heart');
  const photo = target.closest<HTMLElement>('.album-photo');
  const hit = heart ?? photo;
  const chapter = hit ? chapterOf(hit) : undefined;
  if (!chapter) return;
  if (heart) {
    const p = chapter.album.photos[Number(heart.dataset.i)];
    if (p) toggleLike(photoItem(p, chapter.album.title));
  } else if (photo) {
    tapPhoto(photo, chapter);
  }
});

// ── Vista en el móvil: fotos grandes o cuadrícula ──

function storedView(): 'feed' | 'grid' {
  try {
    return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'feed';
  } catch {
    return 'feed';
  }
}

function views() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.album-view')];
  if (!root || !buttons.length) return;
  const apply = (view: 'feed' | 'grid') => {
    root.classList.toggle('is-grid', view === 'grid');
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  };
  apply(storedView());
  buttons.forEach((b) => b.addEventListener('click', () => {
    const view = b.dataset.view === 'grid' ? 'grid' : 'feed';
    apply(view);
    try { localStorage.setItem(VIEW_KEY, view); } catch { /* sin storage: dura lo que la página */ }
  }));
}

// ── El álbum a la vista: URL, título de la pestaña, selector de idioma y «visto» ──

let active: Chapter | undefined;
let firstChapter: Chapter | undefined;
const reached = new Set<string>();

function setCurrent(chapter: Chapter | undefined) {
  if (!chapter || chapter === active) return;
  active = chapter;
  const swap = (path: string) => path.replace(/\/portafolio\/[^/?#]+/, `/portafolio/${chapter.slug}`);
  const path = swap(location.pathname);
  if (path !== location.pathname) history.replaceState(history.state, '', path + location.search);
  document.title = chapter.pageTitle;
  document.querySelectorAll<HTMLAnchorElement>('a.lang-btn[hreflang]').forEach((a) => a.setAttribute('href', swap(a.getAttribute('href') ?? '')));
  markSeen(chapter.slug);
  if (chapter !== firstChapter && !reached.has(chapter.slug)) {
    reached.add(chapter.slug);
    track('album_next', { slug: chapter.slug });
  }
}

const currentObserver = canObserve()
  ? new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) setCurrent(chapters.get(e.target));
  }, { rootMargin: CURRENT_LINE })
  : null;

function register(chapter: Chapter) {
  chapters.set(chapter.el, chapter);
  currentObserver?.observe(chapter.el);
}

// ── Scroll infinito: el siguiente álbum se pinta debajo ──

/** Una copia del molde de foto con los datos de `p` (lo mismo que pinta AlbumPhotoCell.astro). */
function fillCell(cell: HTMLElement, p: ApiPhoto, i: number, total: number): HTMLElement {
  const button = cell.querySelector<HTMLElement>('.album-photo');
  if (button) {
    button.dataset.i = String(i);
    button.style.setProperty('--r', (p.h ? p.w / p.h : 1).toFixed(4));
    button.setAttribute('aria-label', `${i + 1} / ${total}`);
  }
  const img = cell.querySelector('img');
  if (img) {
    img.loading = 'lazy';
    img.srcset = photoSrcset(p);
    img.src = p.mid ?? p.src;
    img.alt = p.alt;
    img.width = p.w;
    img.height = p.h;
  }
  const num = cell.querySelector('.alb-num');
  if (num) num.textContent = pad(i + 1);
  const heart = cell.querySelector<HTMLElement>('.album-heart');
  if (heart) {
    heart.dataset.i = String(i);
    heart.setAttribute('aria-label', (heart.getAttribute('aria-label') ?? '').replace(/\(\d+\)$/, `(${i + 1})`));
  }
  const count = cell.querySelector('.album-cell-count');
  if (count) count.textContent = `${i + 1} / ${total}`;
  return cell;
}

/** Pinta el álbum con el molde antes de `before` y lo apunta como capítulo (null si el molde no está). */
function addChapter(data: ApiAlbum, tpl: HTMLTemplateElement, before: Element, config: FeedConfig): Chapter | null {
  const section = tpl.content.firstElementChild?.cloneNode(true) as HTMLElement | undefined;
  const gallery = section?.querySelector('[data-gallery]');
  const proto = gallery?.querySelector<HTMLElement>('.album-cell');
  if (!section || !gallery || !proto) return null;
  const total = data.photos.length;
  const category = config.categories[data.category] ?? '';
  const { labels } = config;
  section.dataset.slug = data.slug;
  const slot = (name: string) => section.querySelector<HTMLElement>(`[data-slot="${name}"]`);
  slot('title')?.replaceChildren(data.title);
  slot('meta')?.replaceChildren([labels.album, category, data.location, data.date, `${total} ${labels.photos}`].filter(Boolean).join(' · '));
  gallery.replaceChildren(...data.photos.map((p, i) => fillCell(proto.cloneNode(true) as HTMLElement, p, i, total)));
  before.before(section);
  const chapter: Chapter = {
    slug: data.slug,
    pageTitle: data.pageTitle || data.title,
    el: section,
    album: {
      title: data.title,
      meta: [category, data.location, data.date].filter(Boolean).join(' · '),
      photos: data.photos.map((p) => ({ src: p.src, thumb: p.thumb, alt: p.alt })),
    },
  };
  register(chapter);
  return chapter;
}

/** El álbum publicado, o null si ya no lo está (404) o el servidor falla: se salta. Sin red, lanza. */
async function fetchAlbum(slug: string, lang: string): Promise<ApiAlbum | null> {
  const res = await fetch(`/api/albums/${encodeURIComponent(slug)}?lang=${lang}`);
  if (!res.ok) return null;
  const data = (await res.json()) as ApiAlbum;
  return Array.isArray(data?.photos) && data.photos.length ? data : null;
}

function infiniteFeed(config: FeedConfig) {
  const end = document.getElementById('albumFeedEnd');
  const tpl = document.getElementById('albumChapterTpl') as HTMLTemplateElement | null;
  const status = end?.querySelector<HTMLElement>('[data-status]');
  const queue = [...config.next];
  if (!end || !tpl || !queue.length || !canObserve()) return;
  let loading = false;
  let added = 0;
  const setStatus = (text: string) => { if (status) status.textContent = text; };

  const observer = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) void loadNext();
  }, { rootMargin: PREFETCH_MARGIN });
  observer.observe(end);

  async function loadNext() {
    if (loading || !queue.length) return;
    loading = true;
    end!.classList.add('is-loading');
    setStatus(config.labels.loading);
    let offline = false;
    while (queue.length) {
      let data: ApiAlbum | null;
      try {
        data = await fetchAlbum(queue[0], config.lang);
      } catch {
        offline = true; // sin red: se reintenta al volver a acercarse al final
        break;
      }
      queue.shift();
      if (data && addChapter(data, tpl!, end!, config)) {
        added++;
        break;
      }
    }
    loading = false;
    end!.classList.remove('is-loading');
    setStatus('');
    if (added) {
      // Los siguientes ya se ven aquí: «Sigue mirando» sobra
      document.querySelector('.album-more')?.setAttribute('hidden', '');
      syncHearts();
    }
    if (!queue.length) {
      observer.disconnect();
      if (added) {
        end!.classList.add('is-done');
        setStatus(config.labels.seenAll);
      }
      return;
    }
    // Si el final sigue cerca (un álbum corto), el observador no vuelve a avisar solo: se le pide otra lectura
    if (!offline) {
      observer.unobserve(end!);
      observer.observe(end!);
    }
  }
}

// ── Arranque ──

const first = readJson<LightboxAlbum>('albumLightboxData');
const config = readJson<FeedConfig>('albumFeedData');
const firstEl = root?.querySelector<HTMLElement>('.album-chapter');
if (first && firstEl) {
  firstChapter = { slug: firstEl.dataset.slug ?? '', pageTitle: document.title, album: first, el: firstEl };
  active = firstChapter;
  register(firstChapter);
  if (firstChapter.slug) markSeen(firstChapter.slug, [firstChapter.slug, ...(config?.next ?? [])]);
  if (config) infiniteFeed(config);
}
views();
syncHearts();
subscribe(syncHearts);
