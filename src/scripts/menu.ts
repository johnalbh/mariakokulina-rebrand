// Menú lateral (marcado en src/components/layout/Header.astro): abrir/cerrar, Escape y foco atrapado.

const toggle = document.getElementById('navToggle');
const overlay = document.getElementById('menuOverlay');
const closeBtn = document.getElementById('menuClose');
const scrim = document.getElementById('menuScrim');

if (toggle && overlay) {
  const isOpen = () => overlay.classList.contains('is-open');

  const setOpen = (open: boolean) => {
    overlay.classList.toggle('is-open', open);
    overlay.setAttribute('aria-hidden', String(!open));
    toggle.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
    (open ? closeBtn : toggle)?.focus();
  };

  toggle.addEventListener('click', () => setOpen(true));
  closeBtn?.addEventListener('click', () => setOpen(false));
  scrim?.addEventListener('click', () => setOpen(false));
  overlay.querySelectorAll('.menu-nav a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) setOpen(false); });

  // Tab circula dentro del panel abierto
  overlay.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab' || !isOpen()) return;
    const focusable = overlay.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
}
