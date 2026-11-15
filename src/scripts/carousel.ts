// Carrusel por scroll-snap con flechas y contador «01 / 05».
// Marcado esperado: un contenedor con [data-carousel] que incluye [data-track], [data-prev], [data-next] y [data-counter]
// (src/components/sections/CarouselNav.astro).
//   data-carousel="cards" → avanza tarjeta a tarjeta y se detiene en los extremos (servicios)
//   data-carousel="pages" → avanza una pantalla completa y vuelve al principio (destinos)

const pad = (n: number) => String(n).padStart(2, '0');

function init(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>('[data-track]');
  const prev = root.querySelector('[data-prev]');
  const next = root.querySelector('[data-next]');
  const counter = root.querySelector('[data-counter]');
  if (!track || !prev || !next) return;

  const items = Array.from(track.children) as HTMLElement[];
  const n = items.length;
  if (!n) return;
  const byPage = root.dataset.carousel === 'pages';

  /** Distancia entre una posición y la siguiente: una pantalla o una tarjeta (con su hueco). */
  const step = () => (byPage || !items[1] ? track.clientWidth : items[1].offsetLeft - items[0].offsetLeft);
  /** Posición actual (0…n-1). Sin medidas (carrusel oculto) se considera la primera. */
  const current = () => {
    const size = step();
    return size > 0 ? Math.round(track.scrollLeft / size) : 0;
  };
  const go = (i: number) => {
    const target = byPage ? (i + n) % n : Math.max(0, Math.min(n - 1, i));
    track.scrollTo({ left: target * step(), behavior: 'smooth' });
  };
  const syncCounter = () => {
    if (counter) counter.textContent = `${pad(Math.min(n, current() + 1))} / ${pad(n)}`;
  };

  prev.addEventListener('click', () => go(current() - 1));
  next.addEventListener('click', () => go(current() + 1));
  track.addEventListener('scroll', syncCounter, { passive: true });
}

document.querySelectorAll<HTMLElement>('[data-carousel]').forEach(init);

// Módulo ES (se carga con <script> en Layout/Header/home.ts y se importa en los tests).
export {};
