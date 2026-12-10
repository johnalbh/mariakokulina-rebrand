// Barra de arriba con la preselección (marcado en Layout.astro, #selBar): aparece en cuanto hay una foto
// guardada, con el número, las últimas miniaturas y el enlace a /<lang>/seleccion/ para verla y enviarla.
// Con la barra visible, <html> lleva .has-sel-bar: la cabecera y el visor bajan su altura (selection.css).
import type { Selection } from '../../lib/selection/codec';
import { getSelection, subscribe } from './store';

/** Miniaturas que caben en la barra; el resto se resume en «+N». */
const MAX_THUMBS = 8;
/** Recuerda que ya se explicó la barra (el aviso sale solo con la primera foto guardada). */
const TIP_SEEN = 'mk-selection-tip';
/** Tiempo que se ve el aviso de la primera foto (un toque lo cierra antes). */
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
    tip.classList.remove('is-visible');
    setTimeout(() => { tip.hidden = true; }, 400);
  };
  tip.hidden = false;
  requestAnimationFrame(() => tip.classList.add('is-visible'));
  tip.addEventListener('click', hide, { once: true });
  setTimeout(hide, TIP_MS);
}

function thumb(src: string): HTMLImageElement {
  const img = document.createElement('img');
  img.src = src;
  img.alt = '';
  img.decoding = 'async';
  return img;
}

export function selectionBar() {
  const bar = document.getElementById('selBar');
  if (!bar) return;
  const counter = bar.querySelector<HTMLElement>('[data-count]')!;
  const thumbs = bar.querySelector<HTMLElement>('[data-thumbs]')!;
  const [one, many] = [counter.dataset.one ?? '', counter.dataset.many ?? ''];
  let shown = -1;

  const render = (sel: Selection) => {
    const n = sel.items.length;
    bar.hidden = n === 0;
    document.documentElement.classList.toggle('has-sel-bar', n > 0);
    counter.textContent = `${n} ${n === 1 ? one : many}`;
    // Las más recientes primero
    const latest = sel.items.slice(-MAX_THUMBS).reverse().map((it) => thumb(it.thumb ?? it.src));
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
