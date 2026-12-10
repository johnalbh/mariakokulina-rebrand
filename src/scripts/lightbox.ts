// Visor de fotos (marcado en src/components/album/AlbumLightbox.astro).
// openLightbox({ title, meta, photos }, índice): foto grande, flechas/teclado/gestos, miniaturas numeradas.
// Guardar la foto en la preselección del visitante (src/scripts/selection/store.ts): botón grande «♡ Me gusta»
// bajo la foto, o un solo clic (un toque) en la propia foto; otro clic la quita. Lo anuncia el corazón del centro
// al pasar el ratón (y en pantallas táctiles unos segundos al abrir). Guardada, admite un comentario para Maria.
import type { SelectionItem } from '../lib/selection/codec';
import { photoItem, setStateText, toggleLike } from './selection/like';
import { isFull, getSelection, setNote, subscribe } from './selection/store';

export interface LightboxPhoto { src: string; thumb: string; alt?: string }
export interface LightboxAlbum { title: string; meta?: string; photos: LightboxPhoto[] }

/** Desplazamiento mínimo del dedo (px) para pasar de foto. */
const SWIPE_MIN_PX = 45;
/** En pantallas táctiles, la pista del centro se ve este tiempo al abrir la primera foto. */
const TOUCH_HINT_MS = 2600;
/** Duración de la animación del corazón grande (selection.css, sel-burst). */
const BURST_MS = 900;

const pad = (n: number) => String(n).padStart(2, '0');
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
/** Pantalla táctil sin ratón (móvil, tableta): no hay «pasar por encima». */
const touchOnly = () => typeof matchMedia === 'function' && matchMedia('(hover: none)').matches;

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

let api: { open: (album: LightboxAlbum, start?: number) => void } | null = null;

function setup() {
  const root = byId('albumLb');
  if (!root) return null;
  const img = byId<HTMLImageElement>('albLbImg');
  const thumbs = byId('albLbThumbs');
  const counter = byId('albLbCounter');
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
  let lastFocus: HTMLElement | null = null;
  let touchHintShown = false;
  const isOpen = () => root.classList.contains('is-open');
  const wrap = (k: number, n: number) => ((k % n) + n) % n;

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
    centerText.textContent = centerText.dataset[`${on ? 'on' : 'off'}${touchOnly() ? 'Touch' : 'Mouse'}`] ?? '';
    noteWrap.hidden = !on;
    if (document.activeElement !== note) note.value = saved?.note ?? '';
    thumbs.querySelectorAll<HTMLElement>('.alb-lb-thumb').forEach((t, i) => t.classList.toggle('is-liked', items.has(album!.photos[i].src)));
    full.hidden = Boolean(saved) || !isFull();
  };

  /** Centra la pista y el corazón grande en la foto (no en el fondo blanco que la rodea). */
  const placeOnPhoto = () => {
    const box = stage.getBoundingClientRect();
    const pic = img.getBoundingClientRect();
    if (!pic.width) return;
    stage.style.setProperty('--ph-top', `${pic.top - box.top}px`);
    stage.style.setProperty('--ph-left', `${pic.left - box.left}px`);
    stage.style.setProperty('--ph-w', `${pic.width}px`);
    stage.style.setProperty('--ph-h', `${pic.height}px`);
  };
  img.addEventListener('load', placeOnPhoto);
  if (typeof ResizeObserver === 'function') new ResizeObserver(placeOnPhoto).observe(stage);

  const insidePhoto = (e: MouseEvent) => {
    const pic = img.getBoundingClientRect();
    return e.clientX >= pic.left && e.clientX <= pic.right && e.clientY >= pic.top && e.clientY <= pic.bottom;
  };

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

  const show = (k: number) => {
    if (!album) return;
    const n = album.photos.length;
    index = wrap(k, n);
    const p = album.photos[index];
    img.src = p.src;
    img.alt = p.alt || album.title;
    counter.textContent = `${index + 1} / ${n}`;
    thumbs.querySelectorAll('.alb-lb-thumb').forEach((t, i) => t.classList.toggle('is-active', i === index));
    thumbs.querySelector('.alb-lb-thumb.is-active')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    preload(index + 1);
    preload(index - 1);
    syncSelection();
  };

  const open = (a: LightboxAlbum, start = 0) => {
    if (!a.photos.length) return;
    album = a;
    title.textContent = a.title;
    meta.textContent = a.meta ?? '';
    thumbs.replaceChildren(...a.photos.map((p, k) => thumbItem(p, k, a.photos.length)));
    show(start);
    root.classList.add('is-open');
    root.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('lb-open');
    document.body.style.overflow = 'hidden';
    lastFocus = document.activeElement as HTMLElement | null;
    closeBtn.focus();
    // Sin ratón no hay «pasar por encima»: la pista del centro se enseña una vez, al abrir la primera foto
    if (touchOnly() && !touchHintShown) {
      touchHintShown = true;
      stage.classList.add('is-hinting');
      setTimeout(() => stage.classList.remove('is-hinting'), TOUCH_HINT_MS);
    }
  };

  const close = () => {
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('lb-open');
    document.body.style.overflow = '';
    lastFocus?.focus?.();
  };

  byId('albLbPrev').addEventListener('click', () => show(index - 1));
  byId('albLbNext').addEventListener('click', () => show(index + 1));
  closeBtn.addEventListener('click', close);
  thumbs.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('.alb-lb-thumb');
    if (b) show(Number(b.dataset.i));
  });
  // Clic en el fondo blanco: cerrar. En la foto: guardarla o quitarla (un solo clic, como dice el corazón del centro).
  stage.addEventListener('click', (e) => {
    if (e.target !== stage) return; // flechas, contador
    if (!insidePhoto(e)) close();
    else if (toggleCurrent()) playBurst();
  });
  // Con ratón: el corazón del centro aparece solo mientras el puntero está sobre la foto
  stage.addEventListener('mousemove', (e) => stage.classList.toggle('is-over-photo', e.target === stage && insidePhoto(e)));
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
    if (e.key === 'ArrowLeft') show(index - 1);
    if (e.key === 'ArrowRight') show(index + 1);
  });

  // Deslizar en móvil
  let touchX: number | null = null;
  stage.addEventListener('touchstart', (e) => { touchX = e.touches[0].clientX; }, { passive: true });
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
