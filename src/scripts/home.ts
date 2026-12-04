// Interacción de la home (src/pages/[lang]/index.astro). Los datos llegan en <script id="homeConfig">.
import { openLightbox, type LightboxPhoto } from './lightbox';
import { photoSrcset } from '../lib/albums/types';
import './carousel';
import './photo-guard';

interface HomeConfig {
  lang: string;
  whatsapp: string;
  bookingUrl: string;
  categories: Record<string, string>;
  strip: { title: string; meta: string; photos: LightboxPhoto[] };
  labels: { sendWhatsapp: string; bookOnline: string; waIntro: string; date: string; place: string; type: string; budget: string };
}

/** Álbum tal como lo devuelve GET /api/albums (src/pages/api/albums.ts). */
interface ApiAlbum {
  slug: string;
  title: string;
  category: string;
  location: string;
  count: number;
  cover: { src: string; thumb: string; mid?: string; w: number; h: number };
}

/** Tipos de evento del formulario que se reservan online (el resto, bodas, va por WhatsApp). */
const SESSION_TYPES = ['couple', 'family', 'other'];

const config = JSON.parse(document.getElementById('homeConfig')?.textContent || '{}') as HomeConfig;

// ── Portafolio: una fila visible; «Cargar más» descubre la siguiente; las pestañas filtran ──
function portfolio() {
  const grid = document.getElementById('pfGrid');
  const moreBtn = document.getElementById('pfMore');
  const template = document.getElementById('pfTileTpl') as HTMLTemplateElement | null;
  if (!grid || !moreBtn) return;

  let tiles = Array.from(grid.querySelectorAll<HTMLElement>('.pf-item'));
  const columns = () => getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  /** Una fila (dos en móvil, donde caben menos columnas). */
  const pageSize = () => (columns() < 3 ? columns() * 2 : columns());
  let category = 'all';
  let shown = pageSize();

  const render = () => {
    const matching = tiles.filter((t) => category === 'all' || t.dataset.cat === category);
    tiles.forEach((t) => { t.hidden = true; });
    matching.slice(0, shown).forEach((t) => { t.hidden = false; });
    moreBtn.hidden = matching.length <= shown;
  };

  const tabs = document.querySelectorAll<HTMLElement>('.pf-tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      category = tab.dataset.cat ?? 'all';
      shown = pageSize();
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      render();
    });
  });
  moreBtn.addEventListener('click', () => { shown += pageSize(); render(); });
  render();

  // La rejilla se compiló con los álbumes de ese momento: al cargar se pide la lista actual a
  // /api/albums para que lo publicado en /admin aparezca sin volver a desplegar.
  if (template) refreshFromApi(grid, template, tiles, (fresh) => {
    tiles = fresh;
    shown = pageSize();
    render();
  });
}

/** Huella de una lista de álbumes: si no cambia, no se vuelve a pintar la rejilla. */
const signature = (list: { slug: string; count: number; title: string }[]) => list.map((a) => `${a.slug}:${a.count}:${a.title}`).join('|');

function refreshFromApi(grid: HTMLElement, template: HTMLTemplateElement, compiled: HTMLElement[], onChange: (tiles: HTMLElement[]) => void) {
  fetch(`/api/albums?lang=${config.lang}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { albums?: ApiAlbum[] } | null) => {
      if (!Array.isArray(data?.albums)) return;
      const current = compiled.map((t) => ({ slug: t.dataset.slug ?? '', count: Number(t.dataset.count), title: t.querySelector('[data-slot="title"]')?.textContent ?? '' }));
      if (signature(current) === signature(data.albums)) return;
      grid.replaceChildren(...data.albums.map((a) => tileFromApi(template, a)));
      onChange(Array.from(grid.querySelectorAll<HTMLElement>('.pf-item')));
    })
    .catch(() => { /* sin red: se queda la rejilla compilada */ });
}

/** Un cuadro de álbum a partir del molde <template id="pfTileTpl"> (el mismo marcado que AlbumCard.astro). */
function tileFromApi(tpl: HTMLTemplateElement, a: ApiAlbum): HTMLElement {
  const el = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLAnchorElement;
  const slot = (name: string) => el.querySelector<HTMLElement>(`[data-slot="${name}"]`);
  el.href = `/${config.lang}/portafolio/${a.slug}`;
  el.dataset.cat = a.category;
  el.dataset.slug = a.slug;
  el.dataset.count = String(a.count);
  const img = el.querySelector('img');
  if (img) {
    img.src = a.cover.thumb;
    img.srcset = photoSrcset(a.cover);
    img.alt = a.title;
    img.width = a.cover.w;
    img.height = a.cover.h;
  }
  const count = slot('count');
  if (count) count.textContent = (count.textContent ?? '').replace(/\d+$/, String(a.count));
  const title = slot('title');
  if (title) title.textContent = a.title;
  const meta = slot('meta');
  if (meta) meta.textContent = `${config.categories[a.category] ?? ''} · ${a.location}`;
  el.hidden = true;
  return el;
}

// ── Tira bajo la portada: cada fotograma se amplía en el visor ──
function photoStrip() {
  document.querySelectorAll<HTMLElement>('#heroStrip .hero-frame').forEach((frame) =>
    frame.addEventListener('click', () => openLightbox(config.strip, Number(frame.dataset.i))),
  );
}

// ── «Consulta tu fecha»: bodas → mensaje de WhatsApp con los datos · sesiones → reserva online ──
function inquireForm() {
  const form = document.getElementById('availForm') as HTMLFormElement | null;
  const type = document.getElementById('avType') as HTMLSelectElement | null;
  const button = document.getElementById('availBtn');
  if (!form || !type || !button) return;
  /** Sesión con reserva online (solo si la web enseña precios: config.bookingUrl no vacío). */
  const isSession = () => Boolean(config.bookingUrl) && SESSION_TYPES.includes(type.value);
  const { labels } = config;

  const syncButton = () => {
    const label = button.querySelector('.availBtn-label');
    if (label) label.textContent = isSession() ? labels.bookOnline : labels.sendWhatsapp;
    const waIcon = button.querySelector<SVGElement>('.availBtn-wa');
    if (waIcon) waIcon.style.display = isSession() ? 'none' : '';
  };
  type.addEventListener('change', syncButton);
  syncButton();

  /** Mensaje de WhatsApp: saludo + una línea por dato rellenado (el tipo siempre). */
  const whatsappMessage = () => {
    const field = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';
    const line = (label: string, value: string) => (value ? [`${label}: ${value}`] : []);
    return [
      labels.waIntro,
      ...line(labels.date, field('date')),
      ...line(labels.place, field('place')),
      `${labels.type}: ${type.options[type.selectedIndex].text}`,
      ...line(labels.budget, field('budget')),
    ].join('\n');
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isSession()) { window.location.href = config.bookingUrl; return; }
    window.open(`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(whatsappMessage())}`, '_blank');
  });
}

portfolio();
photoStrip();
inquireForm();
