// Visor de fotos (marcado en src/components/album/AlbumLightbox.astro).
// openLightbox({ title, meta, photos }, índice): foto grande, flechas/teclado/gestos, miniaturas numeradas.

export interface LightboxPhoto { src: string; thumb: string; alt?: string }
export interface LightboxAlbum { title: string; meta?: string; photos: LightboxPhoto[] }

/** Desplazamiento mínimo del dedo (px) para pasar de foto. */
const SWIPE_MIN_PX = 45;

const pad = (n: number) => String(n).padStart(2, '0');
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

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

  let album: LightboxAlbum | null = null;
  let index = 0;
  let lastFocus: HTMLElement | null = null;
  const isOpen = () => root.classList.contains('is-open');
  const wrap = (k: number, n: number) => ((k % n) + n) % n;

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
    document.body.style.overflow = 'hidden';
    lastFocus = document.activeElement as HTMLElement | null;
    closeBtn.focus();
  };

  const close = () => {
    root.classList.remove('is-open');
    root.setAttribute('aria-hidden', 'true');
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
  // Clic en el fondo (no en la foto ni en los botones): cerrar.
  stage.addEventListener('click', (e) => { if (e.target === stage) close(); });
  document.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.key === 'Escape') close();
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
