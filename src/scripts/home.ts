// Interacción de la home (src/pages/[lang]/index.astro). Los datos llegan en <script id="homeConfig">.
import { openLightbox, type LightboxPhoto } from './lightbox';
import { newAlbums } from './seen-albums';
import { photoSrcset } from '../lib/albums/types';
import './carousel';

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
/**
 * Veces que el portafolio descubre solo la fila siguiente al bajar (como un scroll infinito); después queda
 * «Cargar más», para que se pueda llegar al resto de la home. Vuelve a empezar al cambiar de pestaña.
 */
const AUTO_LOADS = 3;
/** La fila siguiente aparece cuando «Cargar más» está a esta distancia de la pantalla. */
const AUTO_LOAD_MARGIN = '0px 0px 320px 0px';

const config = JSON.parse(document.getElementById('homeConfig')?.textContent || '{}') as HomeConfig;

// ── Portafolio: una fila visible; al bajar aparecen las siguientes (y «Cargar más»); las pestañas filtran ──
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
  let autoLoads = 0;

  /** Muestra los `shown` primeros de la pestaña; los recién descubiertos entran con un fundido (sections.css). */
  const render = (reveal = false) => {
    const matching = tiles.filter((t) => category === 'all' || t.dataset.cat === category);
    const visible = new Set(matching.slice(0, shown));
    tiles.forEach((t) => {
      const show = visible.has(t);
      if (!reveal) t.classList.remove('pf-in');
      else if (show && t.hidden) t.classList.add('pf-in');
      t.hidden = !show;
    });
    moreBtn.hidden = matching.length <= shown;
  };
  const loadMore = () => { shown += pageSize(); render(true); };

  const tabs = document.querySelectorAll<HTMLElement>('.pf-tab');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      category = tab.dataset.cat ?? 'all';
      shown = pageSize();
      autoLoads = 0;
      tabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', String(t === tab));
      });
      render();
    });
  });
  moreBtn.addEventListener('click', loadMore);
  render();

  // Al acercarse al botón (al final de lo que se ve) se descubre la fila siguiente sin pulsar nada
  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || moreBtn.hidden || autoLoads >= AUTO_LOADS) return;
      autoLoads++;
      loadMore();
      // Si el botón sigue cerca (filas bajas), el observador no vuelve a avisar solo: se le pide otra lectura
      observer.unobserve(moreBtn);
      observer.observe(moreBtn);
    }, { rootMargin: AUTO_LOAD_MARGIN });
    observer.observe(moreBtn);
  }

  // La rejilla se compiló con los álbumes de ese momento: al cargar se pide la lista actual a
  // /api/albums para que lo publicado en /admin aparezca sin volver a desplegar.
  const refreshed = template
    ? refreshFromApi(grid, template, tiles, (fresh) => {
      tiles = fresh;
      shown = pageSize();
      render();
    })
    : Promise.resolve();
  // «Nuevo» sobre lo publicado desde la primera visita, con la lista ya al día
  void refreshed.then(() => markNew(tiles));
}

/** Rótulo «Nuevo» en los álbumes que este visitante no conocía (src/scripts/seen-albums.ts). */
function markNew(tiles: HTMLElement[]) {
  const fresh = newAlbums(tiles.map((t) => t.dataset.slug ?? '').filter(Boolean));
  tiles.forEach((t) => {
    const badge = t.querySelector<HTMLElement>('[data-slot="new"]');
    if (badge) badge.hidden = !fresh.has(t.dataset.slug ?? '');
  });
}

/** Huella de una lista de álbumes: si no cambia, no se vuelve a pintar la rejilla. */
const signature = (list: { slug: string; count: number; title: string }[]) => list.map((a) => `${a.slug}:${a.count}:${a.title}`).join('|');

async function refreshFromApi(grid: HTMLElement, template: HTMLTemplateElement, compiled: HTMLElement[], onChange: (tiles: HTMLElement[]) => void) {
  let data: { albums?: ApiAlbum[] } | null;
  try {
    const r = await fetch(`/api/albums?lang=${config.lang}`);
    data = r.ok ? await r.json() : null;
  } catch {
    return; // sin red: se queda la rejilla compilada
  }
  if (!Array.isArray(data?.albums)) return;
  const current = compiled.map((t) => ({ slug: t.dataset.slug ?? '', count: Number(t.dataset.count), title: t.querySelector('[data-slot="title"]')?.textContent ?? '' }));
  if (signature(current) === signature(data.albums)) return;
  grid.replaceChildren(...data.albums.map((a) => tileFromApi(template, a)));
  onChange(Array.from(grid.querySelectorAll<HTMLElement>('.pf-item')));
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
