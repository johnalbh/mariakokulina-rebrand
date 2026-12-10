// Comportamiento común a todas las páginas (lo carga Layout.astro).
import './photo-guard';
import { selectionBar } from './selection/bar';

/** Píxeles de scroll a partir de los que la cabecera muestra su borde inferior. */
const HEADER_SCROLLED_AT = 60;
/** La barra de CTA móvil aparece al pasar este tanto por uno de la primera pantalla (la portada). */
const MOBILE_CTA_AFTER_VIEWPORT = 0.7;
/** Parte visible de un bloque para considerarlo «en pantalla». */
const VISIBLE_THRESHOLD = 0.12;
/** Pestaña en modo edición (lo guarda src/scripts/inline-edit al entrar con ?editar). */
const EDIT_FLAG = 'mk-edit';

/** Cabecera: estado compacto al bajar. */
function stickyHeader() {
  const header = document.getElementById('siteHeader');
  if (!header) return;
  const sync = () => header.classList.toggle('is-scrolled', window.scrollY > HEADER_SCROLLED_AT);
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
    { threshold: VISIBLE_THRESHOLD, rootMargin: '0px 0px -40px 0px' },
  );
  document.querySelectorAll('.reveal, .reveal-right').forEach((el) => io.observe(el));
}

function footerYear() {
  const el = document.getElementById('year');
  if (el) el.textContent = String(new Date().getFullYear());
}

type Analytics = (type: string, payload: object) => void;

/** Qué clic cuenta como conversión, según adónde lleva el enlace. */
const CONVERSIONS: { match: string; name: string }[] = [
  { match: 'wa.me', name: 'whatsapp_click' },
  { match: '/reservar', name: 'booking_click' },
  { match: 'cal.com', name: 'call_click' },
];

/** Conversiones → Vercel Web Analytics (`va` solo existe en producción). */
function trackConversions() {
  document.addEventListener('click', (e) => {
    const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]');
    const va = (window as unknown as { va?: Analytics }).va;
    if (!a || typeof va !== 'function') return;
    const href = a.getAttribute('href') ?? '';
    const conversion = CONVERSIONS.find((c) => href.includes(c.match));
    if (!conversion) return;
    const spot = a.closest('[id]')?.id || a.className.split(' ')[0] || 'page';
    va('event', { name: conversion.name, data: { spot } });
  }, { capture: true, passive: true });
}

/** Barra de llamada a la acción en móvil: aparece tras la portada y se oculta sobre su formulario destino. */
function mobileCtaBar() {
  const bar = document.getElementById('mobileCta');
  if (!bar) return;
  let targetOnScreen = false;
  const sync = () => {
    const show = window.scrollY > window.innerHeight * MOBILE_CTA_AFTER_VIEWPORT && !targetOnScreen;
    bar.classList.toggle('is-visible', show);
    document.body.classList.toggle('has-mobile-cta', show);
  };
  const target = bar.dataset.target ? document.querySelector(bar.dataset.target) : null;
  if (target) new IntersectionObserver(([e]) => { targetOnScreen = e.isIntersecting; sync(); }, { threshold: VISIBLE_THRESHOLD }).observe(target);
  window.addEventListener('scroll', sync, { passive: true });
  sync();
}

/** ¿Pidió Maria el modo edición? (?editar en la URL, o ya activado en esta pestaña). */
function editModeRequested(): boolean {
  try {
    return new URLSearchParams(location.search).has('editar') || sessionStorage.getItem(EDIT_FLAG) === '1';
  } catch {
    return false; // sin storage (navegación privada estricta)
  }
}

/**
 * Modo edición de textos para Maria (/es/?editar). Va en un archivo aparte que solo se descarga
 * entonces: los visitantes no cargan nada de más.
 */
function inlineEditor() {
  if (editModeRequested()) import('./inline-edit').catch((e) => console.error('[editar]', e));
}

/** Cada pieza arranca por separado: si una falla (navegador antiguo, marcado inesperado), las demás siguen. */
function start(...features: (() => void)[]) {
  for (const feature of features) {
    try { feature(); } catch (e) { console.error(`[site] ${feature.name}`, e); }
  }
}

start(stickyHeader, revealOnScroll, footerYear, trackConversions, mobileCtaBar, selectionBar, inlineEditor);

// Módulo ES (se carga con <script> en Layout/Header/home.ts y se importa en los tests).
export {};
