// Página /<lang>/seleccion/ (src/pages/[lang]/seleccion.astro).
//   · Vista propia: pinta la preselección guardada (fotos y álbumes enteros, comentario editable, quitar), y
//     nombre + mensaje para Maria. El botón de WhatsApp lleva siempre el enlace al día (/<lang>/seleccion/?s=…)
//     dentro del mensaje. Una foto se abre en el visor; un álbum entero lleva a su página.
//   · Vista compartida (?s=…): ya viene pintada del servidor; aquí solo se abre el visor.
import { encodeSelection, isPhotoItem, itemKey, type Selection, type SelectionItem } from '../../lib/selection/codec';
import { countText, sayCount, type CountWords } from '../../lib/selection/summary';
import { track } from '../analytics';
import { openLightbox, type LightboxAlbum } from '../lightbox';
import { clear, getSelection, remove, setDetails, setNote, subscribe } from './store';

interface PageData {
  mode: 'own' | 'shared';
  wa: string;
  lang: string;
  /** Para contar: «1 álbum · 3 fotos» (lib/selection/summary.ts). */
  words: CountWords;
  /** «Álbum completo», «Ver el álbum» y la pista de su comentario (tarjeta de un álbum entero), y el principio de su dirección. */
  wholeAlbum: string;
  viewAlbum: string;
  albumNotePlaceholder: string;
  albumBase: string;
  /** {n} = «1 álbum · 3 fotos» · {url} = enlace */
  waText: string;
  copied: string;
  clear: string;
  clearConfirm: string;
  lightboxTitle: string;
  items: SelectionItem[];
}

/** Tiempo que el botón «Borrar toda la preselección» espera la segunda pulsación de confirmación. */
const CLEAR_CONFIRM_MS = 4000;
/** Espera tras la última tecla antes de rehacer el enlace de WhatsApp. */
const LINK_DEBOUNCE_MS = 200;

const data = JSON.parse(document.getElementById('selectionData')?.textContent ?? 'null') as PageData | null;
const pad = (n: number) => String(n).padStart(2, '0');
const count = (items: SelectionItem[]) => countText(items, data!.words, data!.lang);

/** El visor con las fotos sueltas (los álbumes enteros no entran: su tarjeta lleva al álbum). */
const toLightbox = (title: string, items: SelectionItem[]): LightboxAlbum => ({
  title,
  photos: items.filter(isPhotoItem).map((it) => ({ src: it.src, thumb: it.thumb ?? it.src, alt: it.title })),
});

/** Enlace a esta preselección (lo que se envía a Maria). */
export async function shareUrl(sel: Selection): Promise<string> {
  const s = await encodeSelection(sel, { dev: import.meta.env.DEV });
  return `${location.origin}${location.pathname}?s=${s}`;
}

/** Texto del mensaje de WhatsApp: saludo, cuántas fotos (y álbumes), enlace y, si lo hay, el nombre como firma. */
export function waMessage(template: string, sel: Selection, url: string): string {
  const text = template.replace('{n}', count(sel.items)).replace('{url}', url);
  return sel.name ? `${text}\n— ${sel.name}` : text;
}

function sharedView(page: PageData) {
  const grid = document.querySelector('.sel-grid');
  grid?.addEventListener('click', (e) => {
    const button = (e.target as Element).closest<HTMLElement>('.sel-card-photo');
    if (button) openLightbox(toLightbox(page.lightboxTitle, page.items), Number(button.dataset.i));
  });
}

function ownView(page: PageData) {
  const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const grid = byId('selGrid');
  const tpl = byId<HTMLTemplateElement>('selCardTpl');
  const empty = byId('selEmpty');
  const toolbar = byId('selToolbar');
  const counter = byId('selCount');
  const form = byId<HTMLFormElement>('selSend');
  const wa = byId<HTMLAnchorElement>('selWa');
  const copy = byId<HTMLButtonElement>('selCopy');
  const clearBtn = byId<HTMLButtonElement>('selClear');
  const status = byId('selStatus');
  const nameInput = form.elements.namedItem('name') as HTMLInputElement;
  const messageInput = form.elements.namedItem('message') as HTMLTextAreaElement;

  let link = '';
  let linkTimer: ReturnType<typeof setTimeout> | undefined;
  const refreshLink = () => {
    clearTimeout(linkTimer);
    // El primero, al momento: el botón tiene que llevar el enlace aunque se pulse nada más cargar
    linkTimer = setTimeout(async () => {
      const sel = getSelection();
      if (!sel.items.length) return;
      link = await shareUrl(sel);
      wa.href = `${page.wa}?text=${encodeURIComponent(waMessage(page.waText, sel, link))}`;
    }, link ? LINK_DEBOUNCE_MS : 0);
  };

  /** Tarjeta de una foto (`photo`: su nº en el visor) o de un álbum entero (un enlace al álbum). */
  const card = (it: SelectionItem, i: number, photo: number): HTMLElement => {
    const li = tpl.content.firstElementChild!.cloneNode(true) as HTMLElement;
    li.dataset.key = itemKey(it);
    const img = li.querySelector('img')!;
    img.src = it.thumb ?? it.src;
    img.alt = it.title ?? '';
    li.querySelector('.alb-num')!.textContent = pad(i + 1);
    const open = li.querySelector<HTMLElement>('[data-open]')!;
    if (it.album) {
      li.classList.add('is-album');
      const link = document.createElement('a');
      link.className = open.className;
      link.href = `${page.albumBase}${encodeURIComponent(it.album)}`;
      link.setAttribute('aria-label', `${page.viewAlbum}: ${it.title ?? ''}`);
      link.append(...open.childNodes);
      open.replaceWith(link);
      const kind = li.querySelector<HTMLElement>('[data-kind]')!;
      kind.textContent = it.count ? `${page.wholeAlbum} · ${sayCount(it.count, page.words.photo, page.lang)}` : page.wholeAlbum;
      kind.hidden = false;
      li.querySelector('textarea')!.placeholder = page.albumNotePlaceholder;
    } else {
      open.dataset.i = String(photo);
    }
    const title = li.querySelector<HTMLElement>('[data-title]')!;
    title.textContent = it.title ?? '';
    title.hidden = !it.title;
    li.querySelector('textarea')!.value = it.note ?? '';
    return li;
  };

  /** Pinta la rejilla entera, salvo mientras se escribe un comentario (se perdería el foco y el cursor). */
  const render = (sel: Selection) => {
    const n = sel.items.length;
    empty.hidden = n > 0;
    form.hidden = n === 0;
    toolbar.hidden = n === 0;
    counter.textContent = count(sel.items);
    const typing = grid.contains(document.activeElement);
    const same = grid.children.length === n && sel.items.every((it, i) => (grid.children[i] as HTMLElement).dataset.key === itemKey(it));
    let photo = 0;
    if (!(typing && same)) grid.replaceChildren(...sel.items.map((it, i) => card(it, i, it.album ? -1 : photo++)));
    if (document.activeElement !== nameInput) nameInput.value = sel.name ?? '';
    if (document.activeElement !== messageInput) messageInput.value = sel.message ?? '';
    refreshLink();
  };

  grid.addEventListener('click', (e) => {
    const target = e.target as Element;
    const key = target.closest<HTMLElement>('.sel-card')?.dataset.key;
    const open = target.closest<HTMLElement>('[data-open]');
    if (!key) return;
    if (target.closest('[data-remove]')) remove(key);
    else if (open) openLightbox(toLightbox(page.lightboxTitle, getSelection().items), Number(open.dataset.i));
  });
  grid.addEventListener('input', (e) => {
    const area = e.target as HTMLTextAreaElement;
    const key = area.closest<HTMLElement>('.sel-card')?.dataset.key;
    const item = getSelection().items.find((it) => itemKey(it) === key);
    if (item) setNote(item, area.value);
  });

  form.addEventListener('input', () => setDetails({ name: nameInput.value, message: messageInput.value }));
  form.addEventListener('submit', (e) => e.preventDefault());

  wa.addEventListener('click', () => {
    const { items } = getSelection();
    track('selection_send', { photos: items.length, albums: items.filter((it) => it.album).length });
  });

  copy.addEventListener('click', async () => {
    const url = link || (await shareUrl(getSelection()));
    try {
      await navigator.clipboard.writeText(url);
      status.textContent = page.copied;
    } catch {
      status.textContent = url; // sin permiso para el portapapeles: al menos se ve el enlace
    }
    track('selection_copy');
  });

  // «Borrar toda la preselección» pide una segunda pulsación (sin diálogos del navegador)
  const clearLabel = clearBtn.querySelector('span')!;
  const arm = (on: boolean) => {
    clearBtn.classList.toggle('is-armed', on);
    clearLabel.textContent = on ? page.clearConfirm : page.clear;
  };
  let disarm: ReturnType<typeof setTimeout> | undefined;
  clearBtn.addEventListener('click', () => {
    clearTimeout(disarm);
    if (clearBtn.classList.contains('is-armed')) {
      arm(false);
      clear();
      return;
    }
    arm(true);
    disarm = setTimeout(() => arm(false), CLEAR_CONFIRM_MS);
  });

  render(getSelection());
  subscribe(render);
}

if (data?.mode === 'shared') sharedView(data);
else if (data) ownView(data);
