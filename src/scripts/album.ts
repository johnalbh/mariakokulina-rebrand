// Página de álbum: cada foto de la rejilla abre el visor en esa posición, y su ♡ la guarda en la
// preselección del visitante sin abrirlo (src/scripts/selection/).
import { openLightbox, type LightboxAlbum } from './lightbox';
import { photoItem, setStateText, toggleLike } from './selection/like';
import { getSelection, subscribe } from './selection/store';

const album = JSON.parse(document.getElementById('albumLightboxData')?.textContent ?? 'null') as LightboxAlbum | null;
const gallery = document.getElementById('albumGallery');

/** Cada ♡ de la rejilla, marcado si su foto está en la preselección. */
function syncHearts() {
  if (!album || !gallery) return;
  const saved = new Set(getSelection().items.map((it) => it.src));
  gallery.querySelectorAll<HTMLElement>('.album-heart').forEach((heart) => {
    const on = saved.has(album.photos[Number(heart.dataset.i)]?.src ?? '');
    heart.setAttribute('aria-pressed', String(on));
    heart.closest('.album-cell')?.classList.toggle('is-saved', on);
    const tip = heart.querySelector<HTMLElement>('.sel-tip');
    if (tip) setStateText(tip, on);
  });
}

gallery?.addEventListener('click', (e) => {
  if (!album) return;
  const target = e.target as Element;
  const heart = target.closest<HTMLElement>('.album-heart');
  const photo = target.closest<HTMLElement>('.album-photo');
  if (heart) {
    const p = album.photos[Number(heart.dataset.i)];
    if (p) toggleLike(photoItem(p, album.title));
  } else if (photo) {
    openLightbox(album, Number(photo.dataset.i));
  }
});

syncHearts();
subscribe(syncHearts);
