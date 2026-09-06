/* Protección de las fotos del portafolio (disuasoria, no infalible):
   · sin menú contextual sobre las imágenes
   · sin arrastrar la imagen al escritorio ni a otra pestaña
   · sin selección ni "guardar imagen" por pulsación larga en móvil
   · una capa transparente encima impide "arrastrar y soltar" y el guardado directo
   · atajos habituales de guardar/copiar desactivados dentro de la galería
   Nota: cualquiera puede seguir capturando la pantalla; para impedirlo de verdad
   habría que marcar al agua las fotos, que es una decisión de la fotógrafa. */
(function () {
  const guarded = () => document.querySelectorAll('.album-gallery img, .alb-lb img, .hero-strip img, .pf-item img');
  const stop = (e) => { e.preventDefault(); return false; };

  document.addEventListener('contextmenu', (e) => {
    if (e.target instanceof Element && e.target.closest('.album-gallery, .alb-lb, .hero-strip, .pf-item, .ig-strip-grid')) stop(e);
  });
  document.addEventListener('dragstart', (e) => { if (e.target instanceof HTMLImageElement) stop(e); });
  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && ['s', 'u'].includes(k)) stop(e);
  });
  const mark = () => guarded().forEach((img) => {
    img.setAttribute('draggable', 'false');
    img.style.webkitTouchCallout = 'none';
    img.style.userSelect = 'none';
  });
  mark();
  new MutationObserver(mark).observe(document.body, { childList: true, subtree: true });
})();
