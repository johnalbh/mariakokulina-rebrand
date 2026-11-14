// Carrusel por scroll-snap con flechas y contador «01 / 05».
// Marcado esperado: un contenedor con [data-carousel] que incluye [data-track], [data-prev], [data-next] y [data-counter].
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
  const byPage = root.dataset.carousel === 'pages';
  const step = () => (byPage || !items[1] ? track.clientWidth : items[1].offsetLeft - items[0].offsetLeft);
  const current = () => Math.round(track.scrollLeft / step());
  const go = (i: number) => {
    const target = byPage ? (i + n) % n : Math.max(0, Math.min(n - 1, i));
    track.scrollTo({ left: target * step(), behavior: 'smooth' });
  };

  prev.addEventListener('click', () => go(current() - 1));
  next.addEventListener('click', () => go(current() + 1));
  track.addEventListener('scroll', () => {
    if (counter) counter.textContent = `${pad(Math.min(n, current() + 1))} / ${pad(n)}`;
  }, { passive: true });
}

document.querySelectorAll<HTMLElement>('[data-carousel]').forEach(init);
