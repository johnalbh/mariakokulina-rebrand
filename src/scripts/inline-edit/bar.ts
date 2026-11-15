// Barra fija del modo edición: idioma, avisos, nº de cambios, Guardar / Deshacer todo / Salir, y el acceso
// con contraseña cuando no hay sesión.
import { h } from './dom';

export type Tone = 'info' | 'ok' | 'warn' | 'err';
export interface Action { label: string; run(): void; primary?: boolean }

interface Options {
  langName: string;
  keystaticHref: string;
  onSave(): void;
  onUndoAll(): void;
  onExit(): void;
  /** Entra con la contraseña; devuelve el error que enseñar o null si fue bien. */
  onLogin(password: string): Promise<string | null>;
}

const DEFAULT_MSG = 'Pulsa cualquier texto con borde para cambiarlo.';
const LOGIN_MSG = 'Entra con la contraseña del panel para editar los textos.';
/** Lo que espera un botón de confirmación a la segunda pulsación. */
const CONFIRM_MS = 4000;

const countLabel = (n: number) => (n === 0 ? 'Sin cambios' : n === 1 ? '1 cambio sin guardar' : `${n} cambios sin guardar`);
const exitQuestion = (n: number) => `${n === 1 ? 'Queda 1 cambio' : `Quedan ${n} cambios`} sin guardar (se quedan en este navegador). ¿Salir?`;

/** Botón que pide una segunda pulsación antes de actuar (si `ask` devuelve la pregunta). */
function confirmButton(label: string, ask: () => string | null, run: () => void) {
  const btn = h('button', { type: 'button', class: 'mk-btn mk-btn--ghost' }, label);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const disarm = () => {
    clearTimeout(timer);
    timer = undefined;
    btn.textContent = label;
  };
  btn.addEventListener('click', () => {
    const question = ask();
    if (!question || timer !== undefined) {
      disarm();
      run();
      return;
    }
    btn.textContent = question;
    timer = setTimeout(disarm, CONFIRM_MS);
  });
  return btn;
}

export function createBar(opts: Options) {
  let count = 0;
  let locked = false; // sin backend de escritura (producción sin GITHUB_CONTENT_TOKEN)

  const msg = h('span', { class: 'mk-bar-msg', role: 'status', 'aria-live': 'polite' }, DEFAULT_MSG);
  const actions = h('span', { class: 'mk-bar-actions' });
  const counter = h('span', { class: 'mk-bar-count' });
  const save = h('button', { type: 'button', class: 'mk-btn mk-btn--primary', onclick: () => opts.onSave() }, 'Guardar');
  const undo = confirmButton('Deshacer todo', () => (count ? '¿Seguro? Pulsa otra vez' : null), () => opts.onUndoAll());
  const exit = confirmButton('Salir', () => (count ? exitQuestion(count) : null), () => opts.onExit());

  const editor = h('div', { class: 'mk-bar-editor' },
    h('a', { class: 'mk-bar-link', href: opts.keystaticHref, target: '_blank', rel: 'noopener' }, 'Fotos y listas de esta página ↗'),
    counter, undo, save, exit,
  );

  const password = h('input', { type: 'password', class: 'mk-input', placeholder: 'Contraseña del panel', autocomplete: 'current-password', 'aria-label': 'Contraseña del panel' });
  const loginBtn = h('button', { type: 'submit', class: 'mk-btn mk-btn--primary' }, 'Entrar');
  const loginForm = h('form', { class: 'mk-bar-login' }, password, loginBtn, h('button', { type: 'button', class: 'mk-btn mk-btn--ghost', onclick: () => opts.onExit() }, 'Salir'));
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginBtn.disabled = true;
    const error = await opts.onLogin(password.value);
    loginBtn.disabled = false;
    if (error) {
      message(error, 'err');
      password.select();
    }
  });

  const el = h('div', { class: 'mk-bar', 'data-tone': 'info' },
    h('span', { class: 'mk-bar-title' }, h('b', {}, '✎ Modo edición'), ` · ${opts.langName}`),
    h('span', { class: 'mk-bar-status' }, msg, actions),
    editor,
  );
  document.body.append(el);

  /** Aviso en la barra, con botones opcionales (p. ej. elegir versión en un conflicto). */
  function message(text: string, tone: Tone = 'info', acts: Action[] = []) {
    msg.textContent = text;
    el.dataset.tone = tone;
    actions.replaceChildren(...acts.map((a) => h('button', {
      type: 'button',
      class: `mk-btn ${a.primary ? 'mk-btn--primary' : 'mk-btn--ghost'}`,
      onclick: () => a.run(),
    }, a.label)));
  }

  const syncSave = (busy = false) => { save.disabled = locked || busy || count === 0; };

  return {
    el,
    message,
    reset: () => message(DEFAULT_MSG),
    setCount(n: number) {
      count = n;
      counter.textContent = countLabel(n);
      counter.classList.toggle('is-dirty', n > 0);
      syncSave();
    },
    busy(on: boolean) {
      syncSave(on);
      save.textContent = on ? 'Guardando…' : 'Guardar';
    },
    showLogin(text = LOGIN_MSG) {
      el.classList.add('is-login');
      if (editor.isConnected) editor.replaceWith(loginForm);
      message(text, 'info');
      password.focus();
    },
    showEditor() {
      el.classList.remove('is-login');
      if (loginForm.isConnected) loginForm.replaceWith(editor);
      password.value = '';
    },
    /** Sin backend de escritura: Guardar queda desactivado para siempre en esta página. */
    disableSave() {
      locked = true;
      save.disabled = true;
      save.title = 'Guardar no está disponible';
    },
  };
}

export type Bar = ReturnType<typeof createBar>;
