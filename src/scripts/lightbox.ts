// Visor de fotos (marcado en src/components/album/AlbumLightbox.astro).
// openLightbox({ title, meta, photos }, índice): foto grande, flechas/teclado/gestos, miniaturas numeradas.

export interface LightboxPhoto { src: string; thumb: string; alt?: string }
export interface LightboxAlbum { title: string; meta?: string; photos: LightboxPhoto[] }

const pad = (n: number) => String(n).padStart(2, '0');
const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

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

  const preload = (k: number) => {
    if (!album) return;
    const p = album.photos[(k + album.photos.length) % album.photos.length];
    if (p) new Image().src = p.src;
  };

  const renderThumbs = () => {
    if (!album) return;
    const n = album.photos.length;
    thumbs.innerHTML = album.photos
      .map((p, k) => `<li><button type="button" class="alb-lb-thumb" data-i="${k}" aria-label="${k + 1} / ${n}"><img src="${p.thumb}" alt="" loading="lazy" decoding="async"/><span class="alb-num">${pad(k + 1)}</span></button></li>`)
      .join('');
  };

  const show = (k: number) => {
    if (!album) return;
    const n = album.photos.length;
    index = ((k % n) + n) % n;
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
    album = a;
    title.textContent = a.title;
    meta.textContent = a.meta ?? '';
    renderThumbs();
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
    if (Math.abs(dx) > 45) show(dx < 0 ? index + 1 : index - 1);
  });

  return { open };
}

export function openLightbox(album: LightboxAlbum, start = 0) {
  api ??= setup();
  api?.open(album, start);
}
