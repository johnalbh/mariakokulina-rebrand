// Protección de las fotos (disuasoria, no infalible): sin menú contextual, sin arrastrarlas,
// sin «guardar imagen» por pulsación larga y sin Cmd/Ctrl+S/U. Una captura de pantalla sigue
// siendo posible; impedirlo de verdad exigiría marca de agua (decisión de la fotógrafa).
// El CSS complementario está en src/styles/lightbox.css (user-select / pointer-events).

const GUARDED = '.album-gallery, .alb-lb, .hero-strip, .pf-item, .ig-strip-grid';

document.addEventListener('contextmenu', (e) => {
  if (e.target instanceof Element && e.target.closest(GUARDED)) e.preventDefault();
});
document.addEventListener('dragstart', (e) => {
  if (e.target instanceof HTMLImageElement) e.preventDefault();
});
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && ['s', 'u'].includes(e.key.toLowerCase())) e.preventDefault();
});
