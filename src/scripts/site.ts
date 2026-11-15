// Comportamiento común a todas las páginas (lo carga Layout.astro).

/** Cabecera: estado compacto al bajar. */
function stickyHeader() {
  const header = document.getElementById('siteHeader');
  if (!header) return;
  const sync = () => header.classList.toggle('is-scrolled', window.scrollY > 60);
  window.addEventListener('scroll', sync, { passive: true });
  sync();
}

/** Aparición suave de los bloques .reveal / .reveal-right al entrar en pantalla. */
function revealOnScroll() {
  const io = new IntersectionObserver(
    (entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add('is-visible');
      io.unobserve(e.target);
    }),
    { threshold: 0.12, rootMargin: '0px 0px -40px 0px' },
  );
  document.querySelectorAll('.reveal, .reveal-right').forEach((el) => io.observe(el));
}

function footerYear() {
  const el = document.getElementById('year');
  if (el) el.textContent = String(new Date().getFullYear());
}

/** Conversiones → Vercel Web Analytics (`va` solo existe en producción). */
function trackConversions() {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
    const va = (window as unknown as { va?: (type: string, payload: object) => void }).va;
    if (!a || typeof va !== 'function') return;
    const href = a.getAttribute('href') ?? '';
    const spot = a.closest('[id]')?.id || a.className.split(' ')[0] || 'page';
    if (href.includes('wa.me')) va('event', { name: 'whatsapp_click', data: { spot } });
    else if (href.includes('/reservar')) va('event', { name: 'booking_click', data: { spot } });
    else if (href.includes('cal.com')) va('event', { name: 'call_click', data: { spot } });
  }, { capture: true, passive: true });
}

/** Barra de llamada a la acción en móvil: aparece tras la portada y se oculta sobre su formulario destino. */
function mobileCtaBar() {
  const bar = document.getElementById('mobileCta');
  if (!bar) return;
  let targetOnScreen = false;
  const sync = () => {
    const show = window.scrollY > window.innerHeight * 0.7 && !targetOnScreen;
    bar.classList.toggle('is-visible', show);
    document.body.classList.toggle('has-mobile-cta', show);
  };
  const target = bar.dataset.target ? document.querySelector(bar.dataset.target) : null;
  if (target) new IntersectionObserver(([e]) => { targetOnScreen = e.isIntersecting; sync(); }, { threshold: 0.12 }).observe(target);
  window.addEventListener('scroll', sync, { passive: true });
  sync();
}

/**
 * Modo edición de textos para Maria (/es/?editar, o ya activado en esta pestaña). Va en un archivo aparte
 * que solo se descarga entonces: los visitantes no cargan nada de más.
 */
function inlineEditor() {
  let on = false;
  try { on = new URLSearchParams(location.search).has('editar') || sessionStorage.getItem('mk-edit') === '1'; } catch { /* sin storage */ }
  if (on) import('./inline-edit').catch((e) => console.error('[editar]', e));
}

stickyHeader();
revealOnScroll();
footerYear();
trackConversions();
mobileCtaBar();
inlineEditor();
