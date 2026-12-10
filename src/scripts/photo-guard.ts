// Protección de las fotos en todas las páginas (la carga site.ts). Es disuasoria, no infalible: lo que se ve
// en pantalla siempre se puede capturar. Por eso la foto grande del visor lleva además una firma discreta
// incrustada (src/lib/albums/watermark.ts) y aquí solo se pone difícil y se avisa:
//   · sin menú contextual («Guardar imagen»), sin arrastrar y sin pulsación larga (CSS: -webkit-touch-callout);
//   · sin Cmd/Ctrl+S (guardar página) ni Cmd/Ctrl+U (código fuente);
//   · aviso de derechos de autor al intentarlo, y al pulsar Imprimir pantalla o los atajos de captura del Mac
//     (si el sistema los deja llegar al navegador); con Imprimir pantalla se vacía además el portapapeles;
//   · con el visor abierto, la foto se oculta si la ventana pierde el foco (herramientas de recorte);
//   · al imprimir, las fotos no salen (CSS @media print en selection.css).
// El aviso (#guardToast) lo pinta Layout.astro en el idioma de la página.

/** Zonas con fotos de Maria (además de cualquier <img>). Fuera de ellas el menú contextual sigue funcionando. */
const GUARDED = '.album-gallery, .alb-lb, .hero-strip, .pf-item, .ig-strip-grid, .sel-grid';
/** Cmd/Ctrl + S (guardar página) y U (ver código fuente). */
const BLOCKED_SHORTCUTS = ['s', 'u'];
/** Atajos de captura del Mac: Cmd+Mayús+3/4/5 (y 6 en la Touch Bar). */
const MAC_CAPTURE_KEYS = ['3', '4', '5', '6'];
/** Tiempo que se ve el aviso. */
const NOTICE_MS = 4500;
/** Tiempo que las fotos quedan ocultas tras un atajo de captura. */
const SHIELD_MS = 1500;

let noticeTimer: ReturnType<typeof setTimeout> | undefined;

/** Muestra el aviso de derechos de autor unos segundos. */
export function showCopyrightNotice() {
  const toast = document.getElementById('guardToast');
  if (!toast) return;
  toast.hidden = false;
  requestAnimationFrame(() => toast.classList.add('is-visible'));
  clearTimeout(noticeTimer);
  noticeTimer = setTimeout(() => {
    toast.classList.remove('is-visible');
    noticeTimer = setTimeout(() => { toast.hidden = true; }, 400);
  }, NOTICE_MS);
}

/** Oculta las fotos (clase en <html>, ver selection.css) durante `ms`, o hasta quitarla si no se da. */
function shield(on: boolean, ms?: number) {
  document.documentElement.classList.toggle('is-shielded', on);
  if (on && ms) setTimeout(() => shield(false), ms);
}

const isGuarded = (target: EventTarget | null) =>
  target instanceof Element && (target instanceof HTMLImageElement || Boolean(target.closest(GUARDED)));

document.addEventListener('contextmenu', (e) => {
  if (!isGuarded(e.target)) return;
  e.preventDefault();
  showCopyrightNotice();
});

document.addEventListener('dragstart', (e) => {
  if (e.target instanceof HTMLImageElement) e.preventDefault();
});

document.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if ((e.metaKey || e.ctrlKey) && !e.shiftKey && BLOCKED_SHORTCUTS.includes(key)) {
    e.preventDefault();
    if (key === 's') showCopyrightNotice();
    return;
  }
  if (e.metaKey && e.shiftKey && MAC_CAPTURE_KEYS.includes(e.key)) {
    shield(true, SHIELD_MS);
    showCopyrightNotice();
  }
});

// Imprimir pantalla (Windows/Linux): el navegador solo recibe la tecla al soltarla, cuando la captura ya está
// en el portapapeles; se sustituye por el aviso (solo si el navegador lo permite sin pedir permiso).
document.addEventListener('keyup', (e) => {
  if (e.key !== 'PrintScreen') return;
  shield(true, SHIELD_MS);
  showCopyrightNotice();
  navigator.clipboard?.writeText(document.getElementById('guardToast')?.textContent?.trim() ?? '').catch(() => {});
});

// Herramientas de recorte (Recortes de Windows, Cmd+Mayús+5): suelen quitar el foco a la ventana.
// Solo con el visor abierto: la foto grande es la que interesa proteger, y así el resto de la web no parpadea.
const lightboxOpen = () => document.querySelector('.alb-lb.is-open') !== null;
window.addEventListener('blur', () => { if (lightboxOpen()) shield(true); });
window.addEventListener('focus', () => shield(false));
