// Barra de arriba con la preselección (marcado en Layout.astro, #selBar): aparece en cuanto hay una foto (o un
// álbum entero) guardada, con cuántos hay («1 álbum · 3 fotos»), las últimas miniaturas (un álbum, como un
// montón de fotos) y el enlace a /<lang>/seleccion/ para verla y enviarla.
// Con la barra visible, <html> lleva .has-sel-bar: la cabecera y el visor bajan su altura (selection.css).
// Guardar una foto no mueve nada de lo que se está mirando: al aparecer o irse la barra se compensa su altura
// (la página no salta) y el aviso de la primera foto no recoge los toques (el carrusel se sigue deslizando).
import type { Selection, SelectionItem } from '../../lib/selection/codec';
import { countText, type CountWords } from '../../lib/selection/summary';
import { getSelection, subscribe } from './store';

/** Miniaturas que caben en la barra; el resto se resume en «+N». */
const MAX_THUMBS = 8;
/** Recuerda que ya se explicó la barra (el aviso sale solo con la primera foto guardada). */
const TIP_SEEN = 'mk-selection-tip';
/** Tiempo que se ve el aviso de la primera foto (cualquier toque o clic en la página lo cierra antes). */
const TIP_MS = 5000;

/** La primera vez que se guarda una foto, explica dónde queda y qué hacer después. */
function firstTip(bar: HTMLElement) {
  const tip = bar.querySelector<HTMLElement>('.sel-bar-tip');
  try {
    if (!tip || localStorage.getItem(TIP_SEEN)) return;
    localStorage.setItem(TIP_SEEN, '1');
  } catch {
    return;
  }
  const hide = () => {
    document.removeEventListener('pointerdown', hide, true);
    document.removeEventListener('wheel', hide, true);
    tip.classList.remove('is-visible');
    setTimeout(() => { tip.hidden = true; }, 400);
  };
  tip.hidden = false;
  requestAnimationFrame(() => tip.classList.add('is-visible'));
  // No tapa nada: el dedo lo atraviesa (selection.css) y el primer toque, en cualquier sitio, lo cierra
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('wheel', hide, { capture: true, passive: true });
  setTimeout(hide, TIP_MS);
}

function thumb(item: SelectionItem): HTMLImageElement {
  const img = document.createElement('img');
  img.src = item.thumb ?? item.src;
  img.alt = '';
  img.decoding = 'async';
  if (item.album) img.className = 'is-album';
  return img;
}

/**
 * Desplaza la página al momento. La web tiene scroll-behavior: smooth (la compensación no debe verse) y no se usa
 * scrollBy({ behavior: 'instant' }): un Safari que no conozca ese valor lanza un error y la barra no se pinta.
 */
function jumpBy(top: number) {
  const html = document.documentElement;
  const before = html.style.scrollBehavior;
  html.style.scrollBehavior = 'auto';
  window.scrollBy(0, top);
  html.style.scrollBehavior = before;
}

export function selectionBar() {
  const bar = document.getElementById('selBar');
  if (!bar) return;
  const counter = bar.querySelector<HTMLElement>('[data-count]')!;
  const thumbs = bar.querySelector<HTMLElement>('[data-thumbs]')!;
  // Palabras del idioma de la página (<script id="selBarWords"> en Layout.astro); sin ellas, solo los números
  let lang = 'es';
  let words: CountWords = { photo: { other: '' }, album: { other: '' } };
  try {
    const data = JSON.parse(document.getElementById('selBarWords')?.textContent ?? '') as { lang: string; words: CountWords };
    lang = data.lang;
    words = data.words;
  } catch {
    // dato roto
  }
  let shown = -1;

  /**
   * Muestra u oculta la barra sin que salte lo que se está mirando: el contenido conserva su sitio en la pantalla
   * (los navegadores sin «scroll anchoring», como Safari, lo moverían la altura de la barra).
   */
  const setVisible = (visible: boolean, keepInPlace: boolean) => {
    if (bar.hidden === !visible) return;
    const content = document.querySelector('main');
    const before = content?.getBoundingClientRect().top ?? 0;
    bar.hidden = !visible;
    document.documentElement.classList.toggle('has-sel-bar', visible);
    if (!keepInPlace) return; // al cargar la página no hay nada que conservar
    const moved = (content?.getBoundingClientRect().top ?? 0) - before;
    if (moved) jumpBy(moved);
  };

  const render = (sel: Selection) => {
    const n = sel.items.length;
    setVisible(n > 0, shown >= 0);
    counter.textContent = countText(sel.items, words, lang);
    // Las más recientes primero
    const latest = sel.items.slice(-MAX_THUMBS).reverse().map(thumb);
    if (n > MAX_THUMBS) {
      const more = document.createElement('span');
      more.className = 'sel-bar-more';
      more.textContent = `+${n - MAX_THUMBS}`;
      thumbs.replaceChildren(...latest, more);
    } else {
      thumbs.replaceChildren(...latest);
    }
    // Al añadir una foto, la barra «late» una vez
    if (shown >= 0 && n > shown) {
      bar.classList.remove('is-bumped');
      void bar.offsetWidth; // reinicia la animación
      bar.classList.add('is-bumped');
      firstTip(bar);
    }
    shown = n;
  };

  render(getSelection());
  subscribe(render);
}
