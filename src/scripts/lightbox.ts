// Visor de fotos (marcado en src/components/album/AlbumLightbox.astro).
// openLightbox({ title, meta, photos }, índice): foto grande, miniaturas numeradas y contador.
// · Con ratón (pantalla ancha): una foto cada vez, flechas, teclado y, con el dedo, deslizar de lado.
// · En el móvil y las pantallas táctiles: visor vertical, como en Instagram. Las fotos van una debajo de otra
//   (#albLbReel) y se pasan deslizando hacia arriba o hacia abajo, de una en una (scroll-snap); solo se
//   cargan las cercanas a la que se ve.
// Guardar la foto en la preselección del visitante (src/scripts/selection/store.ts): botón «♡ Me gusta» bajo la
// foto, o un clic (un toque) en la propia foto; otro clic la quita. En el visor vertical táctil, como en Instagram,
// un doble toque la guarda (nunca la quita: eso, con el ♡) y un toque suelto no hace nada. Lo anuncia el corazón
// del centro al pasar el ratón (y en pantallas táctiles unos segundos al abrir). Guardada, admite un comentario.
import type { SelectionItem } from '../lib/selection/codec';
import { photoItem, setStateText, toggleLike } from './selection/like';
import { isFull, isSelected, getSelection, setNote, subscribe } from './selection/store';

export interface LightboxPhoto { src: string; thumb: string; alt?: string }
export interface LightboxAlbum { title: string; meta?: string; photos: LightboxPhoto[] }

/** Desplazamiento mínimo del dedo (px) para pasar de foto en el visor horizontal. */
const SWIPE_MIN_PX = 45;
/** En pantallas táctiles, la pista del centro se ve este tiempo al abrir la primera foto. */
const TOUCH_HINT_MS = 2600;
/** «Desliza hacia arriba»: se ve este tiempo (o hasta el primer deslizamiento) al abrir el visor vertical. */
const SWIPE_HINT_MS = 3500;
/** Duración de la animación del corazón grande (selection.css, sel-burst). */
const BURST_MS = 900;
/** Dos toques en la foto dentro de este tiempo (ms) son un doble toque. */
const DOUBLE_TAP_MS = 300;
/** Visor vertical: en pantallas táctiles (móvil, tableta) y en las estrechas aunque tengan ratón. */
const VERTICAL_QUERY = '(hover: none), (max-width: 760px)';
/** Visor vertical: fotos que se cargan por delante de la que se ve (y una por detrás). */
const REEL_AHEAD = 2;
/** Visor vertical: sin desplazarse durante este tiempo (ms), la foto ha llegado a su sitio. */
const SCROLL_IDLE_MS = 140;

const pad = (n: number) => String(n).padStart(2, '0');
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const matches = (query: string) => typeof matchMedia === 'function' && matchMedia(query).matches;
/** Pantalla táctil sin ratón (móvil, tableta): no hay «pasar por encima». */
const touchOnly = () => matches('(hover: none)');

/** Miniatura numerada (con DOM, no con innerHTML: las URLs nunca se interpretan como marcado). */
function thumbItem(p: LightboxPhoto, k: number, total: number): HTMLLIElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'alb-lb-thumb';
  button.dataset.i = String(k);
  button.setAttribute('aria-label', `${k + 1} / ${total}`);
  const img = document.createElement('img');
  img.src = p.thumb;
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  const num = document.createElement('span');
  num.className = 'alb-num';
  num.textContent = pad(k + 1);
  button.append(img, num);
  const li = document.createElement('li');
  li.append(button);
  return li;
}

/** Una foto del visor vertical. La imagen se pide al acercarse a ella (data-src → src, ver loadAround). */
function slideItem(p: LightboxPhoto, k: number, alt: string): HTMLDivElement {
  const slide = document.createElement('div');
  slide.className = 'alb-lb-slide';
  slide.dataset.i = String(k);
  const img = document.createElement('img');
  img.alt = alt;
  img.decoding = 'async';
  img.dataset.src = p.src;
  slide.append(img);
  return slide;
}

let api: { open: (album: LightboxAlbum, start?: number) => void } | null = null;

function setup() {
  const root = byId('albumLb');
  if (!root) return null;
  const img = byId<HTMLImageElement>('albLbImg');
  const reel = byId('albLbReel');
  const swipeHint = byId('albLbSwipe');
  const thumbs = byId('albLbThumbs');
  const counter = byId('albLbCounter');
  const count = byId('albLbCount');
  const title = byId('albLbTitle');
  const meta = byId('albLbMeta');
  const stage = byId('albLbStage');
  const closeBtn = byId('albLbClose');
  const likeBtn = byId<HTMLButtonElement>('albLbLike');
  const burst = byId('albLbBurst');
  const center = byId('albLbCenter');
  const centerText = center.querySelector<HTMLElement>('.alb-lb-center-text')!;
  const noteWrap = byId('albLbNoteWrap');
  const note = byId<HTMLInputElement>('albLbNote');
  const full = byId('albLbFull');

  let album: LightboxAlbum | null = null;
  let index = 0;
  let vertical = false;
  let lastFocus: HTMLElement | null = null;
  let touchHintShown = false;
  let swipeHintShown = false;
  let swipeHintTimer = 0;
  let scrollIdle = 0;
  let lastTap = 0;
  const isOpen = () => root.classList.contains('is-open');
  /** Visor vertical en pantalla táctil: la foto se guarda con un doble toque, como en Instagram. */
  const doubleTapMode = () => vertical && touchOnly();
  const wrap = (k: number, n: number) => ((k % n) + n) % n;

  /** La foto que se ve: la única del visor horizontal o la de la diapositiva actual del vertical. */
  const currentImg = (): HTMLImageElement =>
    (vertical ? reel.children[index]?.querySelector('img') : null) ?? img;

  /** La foto a la vista como elemento de la preselección (el título dice de qué álbum o página viene). */
  const current = (): SelectionItem | null => (album ? photoItem(album.photos[index], album.title) : null);

  /** ♡, comentario y miniaturas marcadas según la preselección guardada. */
  const syncSelection = () => {
    if (!album) return;
    const items = new Map(getSelection().items.map((it) => [it.src, it]));
    const saved = items.get(album.photos[index]?.src ?? '');
    const on = Boolean(saved);
    likeBtn.setAttribute('aria-pressed', String(on));
    likeBtn.querySelectorAll<HTMLElement>('[data-on]').forEach((label) => setStateText(label, on));
    // Corazón del centro: cómo guardarla o quitarla, en palabras de ratón o de pantalla táctil
    center.classList.toggle('is-liked', on);
    const gesture = doubleTapMode() ? 'Double' : touchOnly() ? 'Touch' : 'Mouse';
    centerText.textContent = centerText.dataset[`${on ? 'on' : 'off'}${gesture}`] ?? '';
    noteWrap.hidden = !on;
    if (document.activeElement !== note) note.value = saved?.note ?? '';
    thumbs.querySelectorAll<HTMLElement>('.alb-lb-thumb').forEach((t, i) => t.classList.toggle('is-liked', items.has(album!.photos[i].src)));
    full.hidden = Boolean(saved) || !isFull();
  };

  /** Centra la pista y el corazón grande en la foto (no en el fondo blanco que la rodea). */
  const placeOnPhoto = () => {
    const box = stage.getBoundingClientRect();
    const pic = currentImg().getBoundingClientRect();
    if (!pic.width) return;
    stage.style.setProperty('--ph-top', `${pic.top - box.top}px`);
    stage.style.setProperty('--ph-left', `${pic.left - box.left}px`);
    stage.style.setProperty('--ph-w', `${pic.width}px`);
    stage.style.setProperty('--ph-h', `${pic.height}px`);
  };
  img.addEventListener('load', placeOnPhoto);
  if (typeof ResizeObserver === 'function') new ResizeObserver(placeOnPhoto).observe(stage);

  const insidePhoto = (e: MouseEvent) => {
    const pic = currentImg().getBoundingClientRect();
    return e.clientX >= pic.left && e.clientX <= pic.right && e.clientY >= pic.top && e.clientY <= pic.bottom;
  };
  /** El clic cae en la superficie de la foto: la capa del escenario o, en el visor vertical, una diapositiva. */
  const onSurface = (e: Event) => e.target === stage || (e.target instanceof Element && e.target.classList.contains('alb-lb-slide'));

  /** Corazón grande que late en el centro de la foto (y tapa un momento la pista). */
  const playBurst = () => {
    burst.classList.remove('is-on');
    void burst.offsetWidth; // reinicia la animación
    burst.classList.add('is-on');
    stage.classList.add('is-bursting');
    setTimeout(() => stage.classList.remove('is-bursting'), BURST_MS);
  };

  /** ♡ o clic en la foto: la guarda o, si ya estaba, la quita (la vista se actualiza con subscribe). */
  const toggleCurrent = () => {
    const item = current();
    return item ? toggleLike(item) : false;
  };

  const preload = (k: number) => {
    if (!album) return;
    new Image().src = album.photos[wrap(k, album.photos.length)].src;
  };

  /** Visor vertical: pide la foto que se ve, la anterior y las siguientes. */
  const loadAround = (k: number) => {
    for (let j = k - 1; j <= k + REEL_AHEAD; j++) {
      const pic = reel.children[j]?.querySelector('img');
      if (pic?.dataset.src && !pic.getAttribute('src')) pic.src = pic.dataset.src;
    }
  };

  /** Visor vertical: lleva la diapositiva k a la vista (sin animación al abrir). */
  const scrollReelTo = (k: number, smooth: boolean) => {
    const top = k * reel.clientHeight;
    if (typeof reel.scrollTo === 'function') reel.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
    else reel.scrollTop = top;
  };

  const hideSwipeHint = () => {
    clearTimeout(swipeHintTimer);
    swipeHint.classList.remove('is-visible');
  };

  /** Foto k (da la vuelta). `scroll`: en el visor vertical, desplazarse hasta ella (no si ya se ha llegado deslizando). */
  const show = (k: number, scroll = true) => {
    if (!album) return;
    const n = album.photos.length;
    index = wrap(k, n);
    const p = album.photos[index];
    if (vertical) {
      loadAround(index);
      if (scroll) scrollReelTo(index, true);
    } else {
      img.src = p.src;
      img.alt = p.alt || album.title;
      preload(index + 1);
      preload(index - 1);
    }
    counter.textContent = `${index + 1} / ${n}`;
    count.textContent = counter.textContent;
    thumbs.querySelectorAll('.alb-lb-thumb').forEach((t, i) => t.classList.toggle('is-active', i === index));
    thumbs.querySelector('.alb-lb-thumb.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    syncSelection();
    if (vertical) placeOnPhoto();
  };

  const open = (a: LightboxAlbum, start = 0) => {
    if (!a.photos.length) return;
    album = a;
    vertical = matches(VERTICAL_QUERY);
    title.textContent = a.title;
    meta.textContent = a.meta ?? '';
    thumbs.replaceChildren(...a.photos.map((p, k) => thumbItem(p, k, a.photos.length)));
    root.classList.toggle('is-vertical', vertical);
    reel.hidden = !vertical;
    reel.replaceChildren(...(vertical ? a.photos.map((p, k) => slideItem(p, k, p.alt || a.title)) : []));
    if (!vertical) img.hidden = false;
    else {
      img.hidden = true;
      img.removeAttribute('src');
    }
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('lb-open');
    document.body.style.overflow = 'hidden';
    show(start, false);
    if (vertical) scrollReelTo(index, false);
    lastFocus = document.activeElement as HTMLElement | null;
    closeBtn.focus();
    // Sin ratón no hay «pasar por encima»: la pista del centro se enseña una vez, al abrir la primera foto
    if (touchOnly() && !touchHintShown) {
      touchHintShown = true;
      stage.classList.add('is-hinting');
      setTimeout(() => stage.classList.remove('is-hinting'), TOUCH_HINT_MS);
    }
    // Visor vertical: «Desliza hacia arriba», una vez, si hay más fotos
    if (vertical && a.photos.length > 1 && !swipeHintShown) {
      swipeHintShown = true;
      swipeHint.classList.add('is-visible');
      swipeHintTimer = window.setTimeout(hideSwipeHint, SWIPE_HINT_MS);
    }
  };

  const close = () => {
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('lb-open');
    document.body.style.overflow = '';
    hideSwipeHint();
    lastFocus?.focus?.();
  };

  byId('albLbPrev').addEventListener('click', () => show(index - 1));
  byId('albLbNext').addEventListener('click', () => show(index + 1));
  closeBtn.addEventListener('click', close);
  thumbs.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.alb-lb-thumb');
    if (b) show(Number(b.dataset.i));
  });
  // Visor vertical: al deslizar, la foto que queda a la vista pasa a ser la actual. Mientras se mueve, la pista
  // del centro se aparta (is-scrolling); al pararse se vuelve a centrar en la foto.
  reel.addEventListener('scroll', () => {
    if (!album || !vertical || !reel.clientHeight) return;
    stage.classList.add('is-scrolling');
    clearTimeout(scrollIdle);
    scrollIdle = window.setTimeout(() => {
      stage.classList.remove('is-scrolling');
      placeOnPhoto();
    }, SCROLL_IDLE_MS);
    const k = Math.round(reel.scrollTop / reel.clientHeight);
    if (k === index || k < 0 || k >= album.photos.length) return; // p. ej. el desplazamiento al abrir
    hideSwipeHint();
    show(k, false);
  }, { passive: true });
  reel.addEventListener('load', (e) => { if (e.target === currentImg()) placeOnPhoto(); }, true);
  /** Doble toque en la foto (visor vertical táctil): la guarda si no lo estaba y late el corazón. */
  const tapReel = (e: MouseEvent) => {
    const now = Date.now();
    const second = now - lastTap < DOUBLE_TAP_MS;
    lastTap = second ? 0 : now;
    if (!second || !insidePhoto(e)) return;
    const item = current();
    if (item && (isSelected(item.src) || toggleLike(item))) playBurst();
  };
  // Clic en el fondo blanco: cerrar. En la foto: guardarla o quitarla (un solo clic, como dice el corazón del centro).
  // En el visor vertical táctil, solo el doble toque (y el fondo no cierra: se toca al deslizar).
  stage.addEventListener('click', (e) => {
    if (!onSurface(e)) return; // flechas, contador
    if (doubleTapMode()) tapReel(e);
    else if (!insidePhoto(e)) close();
    else if (toggleCurrent()) playBurst();
  });
  // Con ratón: el corazón del centro aparece solo mientras el puntero está sobre la foto
  stage.addEventListener('mousemove', (e) => stage.classList.toggle('is-over-photo', onSurface(e) && insidePhoto(e)));
  stage.addEventListener('mouseleave', () => stage.classList.remove('is-over-photo'));
  likeBtn.addEventListener('click', toggleCurrent);
  // Escribir un comentario guarda también la foto
  note.addEventListener('input', () => {
    const item = current();
    if (item) setNote(item, note.value);
  });
  note.addEventListener('keydown', (e) => { if (e.key === 'Enter') note.blur(); });
  subscribe(() => { if (isOpen()) syncSelection(); });

  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') close();
    // Mientras se escribe el comentario, las flechas mueven el cursor, no la foto
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault(); // en el visor vertical, que no lo desplace además el navegador
      show(index - 1);
    }
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      show(index + 1);
    }
  });

  // Visor horizontal con el dedo (pantalla táctil con ratón): deslizar de lado pasa de foto
  let touchX: number | null = null;
  stage.addEventListener('touchstart', (e) => { touchX = vertical ? null : e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    touchX = null;
    if (Math.abs(dx) > SWIPE_MIN_PX) show(dx < 0 ? index + 1 : index - 1);
  });

  return { open };
}

export function openLightbox(album: LightboxAlbum, start = 0) {
  api ??= setup();
  api?.open(album, start);
}
