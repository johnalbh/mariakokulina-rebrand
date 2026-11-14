// Página de álbum: cada foto de la rejilla abre el visor en esa posición.
import { openLightbox, type LightboxAlbum } from './lightbox';
import './photo-guard';

const album = JSON.parse(document.getElementById('albumLightboxData')?.textContent ?? 'null') as LightboxAlbum | null;

document.getElementById('albumGallery')?.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLElement>('.album-photo');
  if (button && album) openLightbox(album, Number(button.dataset.i));
});
