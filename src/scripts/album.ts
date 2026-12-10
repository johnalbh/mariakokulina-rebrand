// Página de álbum (src/pages/[lang]/portafolio/[slug].astro):
// · cada foto abre el visor en su posición; su ♡ la guarda o la quita (un toque) sin abrir nada
//   (src/scripts/selection/);
// · en el móvil, cada álbum es como una publicación de Instagram (por defecto): sus fotos en un carrusel que se
//   pasa de lado, con puntos debajo, «♡ Me gusta el álbum» (el álbum entero, un solo elemento de la preselección)
//   y el número de la foto; o cuadrícula (se recuerda). En el carrusel, como en Instagram, dos toques en la foto
//   la guardan con un corazón grande que late (si ya estaba, ahí se queda; la quita su ♡ de la esquina, que solo
//   tienen las guardadas) y un toque la abre en grande. Al abrir el primer álbum, «Toca dos veces para
//   guardarla», una vez;
// · «Sigue bajando»: aviso discreto abajo al abrir el álbum, que se va en cuanto se baja;
// · al bajar hasta el final se carga debajo el siguiente álbum publicado (GET /api/albums/[slug], molde
//   <template id="albumChapterTpl">), y así hasta verlos todos. La URL, el título de la pestaña y el selector
//   de idioma siguen al álbum que está a la vista.
import { photoSrcset, postRatio } from '../lib/albums/types';
import { track } from './analytics';
import { openLightbox, type LightboxAlbum } from './lightbox';
import { markSeen } from './seen-albums';
import { isPhotoItem } from '../lib/selection/codec';
import { albumItem, photoItem, saveLike, setStateText, toggleLike } from './selection/like';
import { getSelection, isAlbumSaved, subscribe } from './selection/store';

/** Datos de la página para el scroll infinito (<script id="albumFeedData">). */
interface FeedConfig {
  lang: string;
  /** Los demás álbumes publicados, empezando por el que va después de este. */
  next: string[];
  categories: Record<string, string>;
  labels: { album: string; photos: string; loading: string; seenAll: string; doubleTapToSave?: string };
}

interface ApiPhoto { src: string; thumb: string; mid?: string; w: number; h: number; alt: string }
/** Álbum tal como lo devuelve GET /api/albums/[slug] (src/pages/api/albums/[slug].ts). */
interface ApiAlbum { slug: string; title: string; pageTitle?: string; category: string; location: string; date: string; cover?: number; photos: ApiPhoto[] }

/**
 * Un álbum pintado en la página: el de la URL o uno de los cargados debajo. `index`: la foto que se ve en su
 * carrusel · `cover`: la de su portada (la que lo representa si se guarda entero).
 */
interface Chapter { slug: string; pageTitle: string; album: LightboxAlbum; el: HTMLElement; index: number; cover: number }

/** «Sigue bajando» aparece si en este tiempo (ms) no se ha empezado a bajar (después de la pista del toque). */
const SCROLL_HINT_DELAY_MS = 3000;
/** Carrusel: la pista «Toca dos veces para guardarla» se ve este tiempo (ms), una vez por visita al sitio. */
const TAP_HINT_MS = 2600;
const TAP_HINT_KEY = 'mk-album-tap-hint';
/** Duración del corazón que late sobre la foto al guardarla (selection.css, sel-burst). */
const BURST_MS = 1000;
/** Carrusel: dos toques en la misma foto con menos de esto (ms) entre ellos la guardan; uno solo la abre después. */
const DOUBLE_TAP_MS = 300;
/** Pantallas en las que la vista de fotos grandes es el carrusel (album.css). */
const CAROUSEL_QUERY = '(max-width: 640px)';
/** …y se va al bajar más de esto (px). */
const SCROLL_HINT_GONE_PX = 40;
/** El siguiente álbum se pide cuando el final de lo cargado está a esta distancia de la pantalla. */
const PREFETCH_MARGIN = '0px 0px 1600px 0px';
/** El álbum «a la vista» es el que cruza esta línea, a un 40 % de la altura de la pantalla. */
const CURRENT_LINE = '-40% 0px -59% 0px';
/** Vista elegida en el móvil: «feed» (carrusel, como en Instagram) o «grid» (cuadrícula). */
const VIEW_KEY = 'mk-album-view';
/** Carrusel: puntos a la vista a la vez (y uno pequeño a cada lado si hay más), como en Instagram. */
const DOTS_WINDOW = 5;
/** Carrusel: fotos que se piden por delante de la que se ve (al deslizar no se ve el hueco). */
const POST_AHEAD = 2;
/** Deslizar de lado sobre la barra de debajo (puntos, ♡): a partir de esta distancia (px) pasa de foto. */
const BAR_SWIPE_PX = 30;

function readJson<T>(id: string): T | null {
  try {
    return JSON.parse(document.getElementById(id)?.textContent ?? 'null') as T | null;
  } catch {
    return null;
  }
}
const pad = (n: number) => String(n).padStart(2, '0');
const canObserve = () => typeof IntersectionObserver === 'function';

const root = document.getElementById('albumFeed');
/** Se ve el carrusel (móvil, vista de fotos grandes): dos toques en la foto la guardan, uno la abre. */
const inCarousel = () =>
  Boolean(root) && !root!.classList.contains('is-grid') && typeof matchMedia === 'function' && matchMedia(CAROUSEL_QUERY).matches;
const chapters = new Map<Element, Chapter>();
const chapterOf = (el: Element) => {
  const section = el.closest('.album-chapter');
  return section ? chapters.get(section) : undefined;
};

// ── ♡ de la preselección ──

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

/**
 * Carrusel: la primera vez que se abre un álbum en la visita, el centro de la primera foto enseña un momento
 * cómo guardarla: el corazón con la bandera, que late dos veces, y «Toca dos veces para guardarla».
 */
function tapHint(chapter: Chapter, text: string | undefined) {
  const photo = chapter.el.querySelector<HTMLElement>('[data-gallery] .album-photo');
  if (!photo || !text || !inCarousel()) return;
  try {
    if (sessionStorage.getItem(TAP_HINT_KEY)) return;
    sessionStorage.setItem(TAP_HINT_KEY, '1');
  } catch {
    return;
  }
  const heart = document.getElementById('albLbCenter')?.querySelector('.alb-lb-center-heart');
  const hint = document.createElement('span');
  hint.className = 'album-tap-hint';
  hint.setAttribute('aria-hidden', 'true');
  if (heart) hint.append(heart.cloneNode(true));
  const label = document.createElement('span');
  label.className = 'album-tap-hint-text photo-label';
  label.textContent = text;
  hint.append(label);
  photo.append(hint);
  requestAnimationFrame(() => hint.classList.add('is-visible'));
  setTimeout(() => {
    hint.classList.remove('is-visible');
    setTimeout(() => hint.remove(), 400);
  }, TAP_HINT_MS);
}

// ── Carrusel del móvil: puntos, ♡ y nº de la foto que se ve ──

/** Puntos: el de la foto que se ve, resaltado; con muchas fotos, solo los cercanos (los de los bordes, pequeños). */
function paintDots(dots: HTMLElement, index: number) {
  const n = dots.children.length;
  const all = n <= DOTS_WINDOW + 2;
  const start = all ? 0 : Math.min(Math.max(index - Math.floor(DOTS_WINDOW / 2), 0), n - DOTS_WINDOW);
  const end = all ? n : start + DOTS_WINDOW;
  [...dots.children].forEach((dot, i) => {
    const inside = i >= start && i < end;
    const edge = i === start - 1 || i === end;
    dot.classList.toggle('is-active', i === index);
    dot.classList.toggle('is-small', !inside && edge);
    dot.classList.toggle('is-off', !inside && !edge);
  });
}

/** La barra de la publicación (puntos, ♡ del álbum y nº) según la foto que se ve; pide ya las siguientes. */
function paintPost(chapter: Chapter) {
  const bar = chapter.el.querySelector<HTMLElement>('[data-post-bar]');
  if (!bar) return;
  const dots = bar.querySelector<HTMLElement>('[data-dots]');
  if (dots) paintDots(dots, chapter.index);
  const count = bar.querySelector('[data-post-count]');
  if (count) count.textContent = `${chapter.index + 1} / ${chapter.album.photos.length}`;
  const like = bar.querySelector<HTMLElement>('[data-post-like]');
  if (like) {
    const on = isAlbumSaved(chapter.slug);
    like.setAttribute('aria-pressed', String(on));
    like.querySelectorAll<HTMLElement>('[data-on]').forEach((label) => setStateText(label, on));
  }
  const imgs = chapter.el.querySelectorAll<HTMLImageElement>('[data-gallery] .album-photo img');
  for (let k = chapter.index + 1; k <= chapter.index + POST_AHEAD && k < imgs.length; k++) {
    if (imgs[k].getAttribute('loading') === 'lazy') imgs[k].setAttribute('loading', 'eager');
  }
}

/** Lleva el carrusel a la foto k (el desplazamiento actualiza puntos, ♡ y nº: ver initPost). */
function goToPhoto(gallery: HTMLElement, k: number) {
  const left = k * gallery.clientWidth;
  if (typeof gallery.scrollTo === 'function') gallery.scrollTo({ left, behavior: 'smooth' });
  else gallery.scrollLeft = left;
}

/**
 * Deslizar de lado sobre la barra de debajo (los puntos o la fila del ♡) pasa de foto, igual que sobre la foto.
 * Un toque sin deslizar sigue siendo un toque (el ♡ guarda la foto).
 */
function barSwipe(chapter: Chapter, gallery: HTMLElement) {
  const bar = chapter.el.querySelector<HTMLElement>('[data-post-bar]');
  if (!bar) return;
  let start: { x: number; y: number } | null = null;
  bar.addEventListener('touchstart', (e) => {
    const t = e.touches[0];
    start = t ? { x: t.clientX, y: t.clientY } : null;
  }, { passive: true });
  bar.addEventListener('touchend', (e) => {
    const t = e.changedTouches[0];
    if (!start || !t || !gallery.clientWidth) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    start = null;
    if (Math.abs(dx) < BAR_SWIPE_PX || Math.abs(dx) < Math.abs(dy)) return; // un toque, o bajando la página
    const last = chapter.album.photos.length - 1;
    goToPhoto(gallery, Math.min(last, Math.max(0, chapter.index + (dx < 0 ? 1 : -1))));
  });
}

/** Prepara el carrusel de un álbum: un punto por foto y, al deslizar, la foto que queda a la vista. */
function initPost(chapter: Chapter) {
  const gallery = chapter.el.querySelector<HTMLElement>('[data-gallery]');
  if (!gallery) return;
  barSwipe(chapter, gallery);
  const n = chapter.album.photos.length;
  const dots = chapter.el.querySelector<HTMLElement>('[data-dots]');
  dots?.replaceChildren(...Array.from({ length: n > 1 ? n : 0 }, () => {
    const dot = document.createElement('span');
    dot.className = 'album-dot';
    return dot;
  }));
  gallery.addEventListener('scroll', () => {
    if (!gallery.clientWidth) return; // cuadrícula o pantalla ancha: no hay carrusel
    const k = Math.min(n - 1, Math.max(0, Math.round(gallery.scrollLeft / gallery.clientWidth)));
    if (k === chapter.index) return;
    chapter.index = k;
    paintPost(chapter);
  }, { passive: true });
  paintPost(chapter);
}

/** Cada ♡ de la página: el de cada foto, si está guardada, y el de cada carrusel, si lo está el álbum entero. */
function syncHearts() {
  if (!root) return;
  chapters.forEach(paintPost);
  const saved = new Set(getSelection().items.filter(isPhotoItem).map((it) => it.src));
  root.querySelectorAll<HTMLElement>('.album-heart').forEach((heart) => {
    const photo = chapterOf(heart)?.album.photos[Number(heart.dataset.i)];
    if (!photo) return;
    const on = saved.has(photo.src);
    heart.setAttribute('aria-pressed', String(on));
    heart.closest('.album-cell')?.classList.toggle('is-saved', on);
    heart.querySelectorAll<HTMLElement>('[data-on]').forEach((label) => setStateText(label, on));
  });
}

/** Primer toque en una foto del carrusel, a la espera de un segundo (ver tapPhoto). */
let lastTap: { photo: HTMLElement; at: number; timer: number } | null = null;

function cancelTap() {
  if (lastTap) clearTimeout(lastTap.timer);
  lastTap = null;
}

/**
 * Carrusel, como en Instagram: dos toques seguidos en la foto la guardan con el corazón grande (si ya estaba, ahí
 * se queda y el corazón vuelve a latir) y uno solo la abre en grande, en cuanto ya no puede llegar el segundo; si
 * entretanto se ha deslizado a otra foto, no (se mira al final: el carrusel puede seguir encajando tras el toque).
 */
function tapPhoto(chapter: Chapter, photo: HTMLElement, i: number) {
  const now = Date.now();
  if (lastTap && lastTap.photo === photo && now - lastTap.at < DOUBLE_TAP_MS) {
    clearTimeout(lastTap.timer);
    lastTap = { photo, at: now, timer: 0 }; // un tercer toque seguido vuelve a guardar, no abre
    const p = chapter.album.photos[i];
    if (p && saveLike(photoItem(p, chapter.album.title))) burst(photo);
    return;
  }
  cancelTap();
  const timer = window.setTimeout(() => {
    lastTap = null;
    if (chapter.index === i) openLightbox(chapter.album, i);
  }, DOUBLE_TAP_MS);
  lastTap = { photo, at: now, timer };
}

root?.addEventListener('click', (e) => {
  const target = e.target as Element;
  // ♡ bajo el carrusel: el álbum entero
  const postLike = target.closest<HTMLElement>('[data-post-like]');
  const post = postLike ? chapterOf(postLike) : undefined;
  if (post) {
    const item = albumItem(post.album, post.slug, post.cover);
    if (item) toggleLike(item);
    return;
  }
  const heart = target.closest<HTMLElement>('.album-heart');
  const photo = target.closest<HTMLElement>('.album-photo');
  const hit = heart ?? photo;
  const chapter = hit ? chapterOf(hit) : undefined;
  if (!chapter) return;
  if (heart) {
    const p = chapter.album.photos[Number(heart.dataset.i)];
    if (p) toggleLike(photoItem(p, chapter.album.title));
  } else if (photo) {
    const i = Number(photo.dataset.i);
    if (inCarousel()) tapPhoto(chapter, photo, i);
    else openLightbox(chapter.album, i);
  }
});

// ── «Sigue bajando» ──

/**
 * Aviso discreto abajo, al abrir el álbum: aparece si en un momento no se ha empezado a bajar (y hay por
 * dónde) y se va en cuanto se baja. Una vez por visita a la página.
 */
function scrollHint() {
  const hint = document.getElementById('albumScrollHint');
  if (!hint) return;
  const scrolled = () => window.scrollY > SCROLL_HINT_GONE_PX;
  const hide = () => {
    hint.classList.remove('is-visible');
    window.removeEventListener('scroll', onScroll);
  };
  const onScroll = () => { if (scrolled()) hide(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.setTimeout(() => {
    const more = document.documentElement.scrollHeight - window.innerHeight > SCROLL_HINT_GONE_PX * 4;
    if (!scrolled() && more && !document.documentElement.classList.contains('lb-open')) hint.classList.add('is-visible');
    else hide();
  }, SCROLL_HINT_DELAY_MS);
}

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
    // Los carruseles vuelven a empezar por la primera foto
    chapters.forEach((chapter) => {
      chapter.index = 0;
      const gallery = chapter.el.querySelector<HTMLElement>('[data-gallery]');
      if (gallery) gallery.scrollLeft = 0;
      paintPost(chapter);
    });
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
  initPost(chapter);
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
  cell.querySelectorAll<HTMLElement>('.album-heart').forEach((b) => {
    b.dataset.i = String(i);
    b.setAttribute('aria-label', (b.getAttribute('aria-label') ?? '').replace(/\(\d+\)$/, `(${i + 1})`));
  });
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
  (gallery as HTMLElement).style.setProperty('--post-r', postRatio(data.photos).toFixed(4));
  before.before(section);
  const chapter: Chapter = {
    slug: data.slug,
    pageTitle: data.pageTitle || data.title,
    el: section,
    index: 0,
    cover: data.cover ?? 0,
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

const first = readJson<LightboxAlbum & { cover?: number }>('albumLightboxData');
const config = readJson<FeedConfig>('albumFeedData');
const firstEl = root?.querySelector<HTMLElement>('.album-chapter');
if (first && firstEl) {
  firstChapter = { slug: firstEl.dataset.slug ?? '', pageTitle: document.title, album: first, el: firstEl, index: 0, cover: first.cover ?? 0 };
  active = firstChapter;
  register(firstChapter);
  if (firstChapter.slug) markSeen(firstChapter.slug, [firstChapter.slug, ...(config?.next ?? [])]);
  if (config) infiniteFeed(config);
}
views();
if (firstChapter) tapHint(firstChapter, config?.labels.doubleTapToSave); // después de views(): en la cuadrícula, no
scrollHint();
syncHearts();
subscribe(syncHearts);
