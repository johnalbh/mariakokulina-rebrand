// Interacción de la home (src/pages/[lang]/index.astro). Los datos llegan en <script id="homeConfig">.
import { openLightbox, type LightboxPhoto } from './lightbox';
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

const config = JSON.parse(document.getElementById('homeConfig')?.textContent ?? '{}') as HomeConfig;

// ── Portafolio: una fila visible; «Cargar más» descubre la siguiente; las pestañas filtran ──
function portfolio() {
  const grid = document.getElementById('pfGrid');
  const moreBtn = document.getElementById('pfMore');
  const template = document.getElementById('pfTileTpl') as HTMLTemplateElement | null;
  if (!grid || !moreBtn) return;

  let tiles = Array.from(grid.querySelectorAll<HTMLElement>('.pf-item'));
  const columns = () => getComputedStyle(grid).gridTemplateColumns.split(' ').length;
  const pageSize = () => (columns() < 3 ? columns() * 2 : columns());
  let category = 'all';
  let shown = pageSize();

  const render = () => {
    const matching = tiles.filter((t) => category === 'all' || t.dataset.cat === category);
    tiles.forEach((t) => { t.hidden = true; });
    matching.slice(0, shown).forEach((t) => { t.hidden = false; });
    moreBtn.hidden = matching.length <= shown;
  };

  document.querySelectorAll<HTMLElement>('.pf-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      category = tab.dataset.cat ?? 'all';
      shown = pageSize();
      document.querySelectorAll('.pf-tab').forEach((t) => {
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
  if (!template) return;
  type ApiAlbum = { slug: string; title: string; category: string; location: string; count: number; cover: { src: string; thumb: string; mid?: string; w: number; h: number } };
  const signature = (list: { slug: string; count: number; title: string }[]) => list.map((a) => `${a.slug}:${a.count}:${a.title}`).join('|');

  fetch(`/api/albums?lang=${config.lang}`)
    .then((r) => (r.ok ? r.json() : null))
    .then((data: { albums: ApiAlbum[] } | null) => {
      if (!data) return;
      const current = tiles.map((t) => ({ slug: t.dataset.slug ?? '', count: Number(t.dataset.count), title: t.querySelector('[data-slot="title"]')?.textContent ?? '' }));
      if (signature(current) === signature(data.albums)) return;
      grid.replaceChildren(...data.albums.map((a) => tileFromApi(template, a)));
      tiles = Array.from(grid.querySelectorAll<HTMLElement>('.pf-item'));
      shown = pageSize();
      render();
    })
    .catch(() => { /* sin red: se queda la rejilla compilada */ });

  function tileFromApi(tpl: HTMLTemplateElement, a: ApiAlbum): HTMLElement {
    const el = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLAnchorElement;
    el.href = `/${config.lang}/portafolio/${a.slug}`;
    el.dataset.cat = a.category;
    el.dataset.slug = a.slug;
    el.dataset.count = String(a.count);
    const img = el.querySelector('img')!;
    img.src = a.cover.thumb;
    img.srcset = [`${a.cover.thumb} 480w`, a.cover.mid ? `${a.cover.mid} 960w` : '', `${a.cover.src} 1600w`].filter(Boolean).join(', ');
    img.alt = a.title;
    img.width = a.cover.w;
    img.height = a.cover.h;
    el.querySelector('[data-slot="count"]')!.textContent = el.querySelector('[data-slot="count"]')!.textContent!.replace(/\d+$/, String(a.count));
    el.querySelector('[data-slot="title"]')!.textContent = a.title;
    el.querySelector('[data-slot="meta"]')!.textContent = `${config.categories[a.category] ?? ''} · ${a.location}`;
    el.hidden = true;
    return el;
  }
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
  const SESSION_TYPES = ['couple', 'family', 'other'];
  const isSession = () => SESSION_TYPES.includes(type.value);

  const syncButton = () => {
    button.querySelector('.availBtn-label')!.textContent = isSession() ? config.labels.bookOnline : config.labels.sendWhatsapp;
    (button.querySelector('.availBtn-wa') as SVGElement).style.display = isSession() ? 'none' : '';
  };
  type.addEventListener('change', syncButton);
  syncButton();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (isSession()) { window.location.href = config.bookingUrl; return; }
    const field = (name: string) => (form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement).value;
    const { labels } = config;
    const lines = [labels.waIntro];
    if (field('date')) lines.push(`${labels.date}: ${field('date')}`);
    if (field('place')) lines.push(`${labels.place}: ${field('place')}`);
    lines.push(`${labels.type}: ${type.options[type.selectedIndex].text}`);
    if (field('budget')) lines.push(`${labels.budget}: ${field('budget')}`);
    window.open(`https://wa.me/${config.whatsapp}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
  });
}

portfolio();
photoStrip();
inquireForm();
