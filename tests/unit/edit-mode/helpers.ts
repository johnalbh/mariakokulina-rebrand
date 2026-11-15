// Ayudantes de los tests del modo edición (happy-dom): una página con textos editables, un servidor
// /api/admin/* simulado con fetch y el arranque del editor con módulos nuevos (pendientes vacíos).
import { vi } from 'vitest';

export const TOKEN_KEY = 'mk-admin-token';
export const PENDING_KEY = 'mk-edit-pending';

/** Última versión guardada de los archivos (lo que devuelve GET /api/admin/content). */
export const savedDocs = () => ({
  home: {
    hero: { title: { es: 'En el *idioma* de tus emociones', en: 'In the *language* of your emotions', uk: '' } },
    about: { body: { es: 'Uno.\n\nDos.', en: 'One.\n\nTwo.', uk: 'Один.\n\nДва.' } },
    services: { items: [{ title: { es: 'Bodas', en: 'Weddings', uk: 'Весілля' } }] },
  },
  testimonials: { title: { es: 'Lo que sienten', en: 'What clients feel', uk: 'Що відчувають' } },
});

/** La página tal como la pinta <CmsText> (español), con una tarjeta enlazada y un acordeón. */
export const PAGE_HTML = `
  <header id="siteHeader"><a href="/es/" id="logo">Maria</a></header>
  <h1 class="reveal" data-cms="home:hero.title" data-cms-kind="rich">En el <em>idioma</em> de tus emociones</h1>
  <div data-cms="home:about.body" data-cms-kind="paras"><p>Uno.</p><p>Dos.</p></div>
  <a href="/es/bodas/" id="card"><span id="cardTitle" data-cms="home:services.items.0.title" data-cms-kind="plain">Bodas</span><img id="cardImg" alt=""></a>
  <details id="faq"><summary><span data-cms="testimonials:title" data-cms-kind="plain">Lo que sienten</span></summary><p>…</p></details>
  <footer><span id="copy" data-cms="testimonials:title" data-cms-kind="plain">Lo que sienten</span></footer>
`;

export interface Request { method: string; path: string; body?: Record<string, unknown>; auth?: string }

const reply = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

/**
 * /api/admin/login y /api/admin/content simulados. `onSave` decide la respuesta a cada POST de contenido
 * (por defecto, guardado correcto en local).
 */
export function fakeServer() {
  const server = {
    docs: savedDocs() as Record<string, unknown>,
    backend: 'local' as 'local' | 'github' | 'readonly',
    requests: [] as Request[],
    onLoad: null as null | (() => Response | Promise<Response>),
    onSave: (_body: Record<string, unknown>): Response | Promise<Response> =>
      reply({ ok: true, changed: true, backend: server.backend, commit: server.backend === 'github' ? 'abc123' : null }),
    saves: () => server.requests.filter((r) => r.method === 'POST' && r.path === '/api/admin/content'),
  };
  const fetchMock = vi.fn(async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const method = init.method ?? 'GET';
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    const auth = (init.headers as Record<string, string> | undefined)?.Authorization;
    server.requests.push({ method, path: url.pathname, body, auth });
    if (url.pathname === '/api/admin/login') {
      return body?.password === 'admin' ? reply({ token: 'token-nuevo' }) : reply({ error: 'Contraseña incorrecta' }, 401);
    }
    if (url.pathname === '/api/admin/content' && method === 'GET') {
      if (server.onLoad) return server.onLoad();
      if (auth !== 'Bearer token-valido' && auth !== 'Bearer token-nuevo') return reply({ error: 'No autorizado' }, 401);
      const files = (url.searchParams.get('files') ?? '').split(',');
      return reply({ backend: server.backend, files: Object.fromEntries(files.map((f) => [f, structuredClone(server.docs[f])])) });
    }
    if (url.pathname === '/api/admin/content' && method === 'POST') return server.onSave(body);
    return reply({ error: 'Ruta no simulada' }, 500);
  });
  vi.stubGlobal('fetch', fetchMock);
  return server;
}

export const jsonReply = reply;

/** Deja que terminen las promesas pendientes (fetch simulado, guardado…). */
export const settle = async (rounds = 5) => {
  for (let i = 0; i < rounds; i++) await new Promise((r) => setTimeout(r, 0));
};

interface BootOptions {
  /** Token de /admin ya guardado en la pestaña ('' = sin sesión). */
  token?: string;
  html?: string;
  lang?: 'es' | 'en' | 'uk';
  /** Pendientes que ya había en localStorage (de otras páginas o de antes de recargar). */
  pending?: Record<string, unknown>;
  /** Aviso guardado antes de recargar. */
  flash?: string;
}

/** Arranca el editor sobre una página nueva, con módulos nuevos (como al cargar la página). */
export async function boot({ token = 'token-valido', html = PAGE_HTML, lang = 'es', pending, flash }: BootOptions = {}) {
  document.documentElement.lang = lang;
  history.replaceState(null, '', `/${lang}/?editar=1&ref=ig`);
  document.body.innerHTML = html;
  if (token) sessionStorage.setItem(TOKEN_KEY, token);
  if (pending) localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
  if (flash) sessionStorage.setItem('mk-edit-flash', flash);

  vi.resetModules();
  const { browser } = await import('../../../src/scripts/inline-edit/browser');
  const insertText = vi.spyOn(browser, 'insertText').mockImplementation(() => {});
  const placeCaret = vi.spyOn(browser, 'placeCaret').mockImplementation(() => {});
  const reload = vi.spyOn(browser, 'reload').mockImplementation(() => {});
  const { startEditor } = await import('../../../src/scripts/inline-edit/editor');
  const { pending: store } = await import('../../../src/scripts/inline-edit/store');
  const editor = startEditor(lang);
  await editor.loaded;
  return { editor, store, insertText, placeCaret, reload };
}

// ── Consultas sobre la interfaz ──

export const $ = <E extends Element = HTMLElement>(selector: string) => document.querySelector<E & HTMLElement>(selector)!;
export const bar = () => $('.mk-bar');
export const barMessage = () => $('.mk-bar-msg').textContent;
export const barCount = () => $('.mk-bar-count').textContent;
export const panel = () => $('.mk-panel');
export const button = (label: string, root: ParentNode = document) =>
  [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === label)!;
export const actionButtons = () => [...document.querySelectorAll<HTMLButtonElement>('.mk-bar-actions button')].map((b) => b.textContent);

// ── Acciones de Maria ──

export const click = (el: Element, init: MouseEventInit = {}) => {
  const e = new MouseEvent('click', { bubbles: true, cancelable: true, clientX: 10, clientY: 10, ...init });
  el.dispatchEvent(e);
  return e;
};
export const pointerDown = (el: Element) => el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
/** Escribe en el elemento en edición: cambia su texto y lanza `input`, como el navegador. */
export const type = (el: HTMLElement, text: string) => {
  el.textContent = text;
  el.dispatchEvent(new Event('input', { bubbles: true }));
};
export const key = (el: Element, k: string) => {
  const e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};
export const beforeInput = (el: Element, inputType: string) => {
  const e = new InputEvent('beforeinput', { inputType, bubbles: true, cancelable: true });
  el.dispatchEvent(e);
  return e;
};
export const paste = (el: Element, text: string) => {
  const e = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(e, 'clipboardData', { value: { getData: (t: string) => (t === 'text/plain' ? text : '') } });
  el.dispatchEvent(e);
  return e;
};
/** Escribe en un idioma de la ficha. */
export const typeInPanel = (lang: string, text: string) => {
  const ta = $<HTMLTextAreaElement>(`.mk-panel textarea[lang="${lang}"]`) as unknown as HTMLTextAreaElement;
  ta.value = text;
  ta.dispatchEvent(new Event('input', { bubbles: true }));
  return ta;
};
