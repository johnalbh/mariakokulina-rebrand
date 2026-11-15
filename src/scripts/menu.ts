// Menú lateral (marcado en src/components/layout/Header.astro): abrir/cerrar, Escape y foco atrapado.
// Cerrado, el panel queda fuera de la pantalla pero en el DOM: `inert` lo saca del tabulador y del lector
// de pantalla (si no, el foco se perdería en enlaces invisibles).

const FOCUSABLE = 'a[href], button:not([disabled])';

const toggle = document.getElementById('navToggle');
const overlay = document.getElementById('menuOverlay');
const closeBtn = document.getElementById('menuClose');
const scrim = document.getElementById('menuScrim');

if (toggle && overlay) {
  const isOpen = () => overlay.classList.contains('is-open');

  const setOpen = (open: boolean) => {
    overlay.classList.toggle('is-open', open);
    overlay.toggleAttribute('inert', !open);
    overlay.setAttribute('aria-hidden', String(!open));
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    (open ? closeBtn : toggle)?.focus();
  };

  /** Tab y Mayús+Tab circulan dentro del panel abierto. */
  const trapFocus = (e: KeyboardEvent) => {
    if (e.key !== 'Tab' || !isOpen()) return;
    const focusable = overlay.querySelectorAll<HTMLElement>(FOCUSABLE);
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  toggle.addEventListener('click', () => setOpen(true));
  closeBtn?.addEventListener('click', () => setOpen(false));
  scrim?.addEventListener('click', () => setOpen(false));
  overlay.querySelectorAll('.menu-nav a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) setOpen(false); });
  overlay.addEventListener('keydown', trapFocus);
}

// Módulo ES (se carga con <script> en Layout/Header/home.ts y se importa en los tests).
export {};
