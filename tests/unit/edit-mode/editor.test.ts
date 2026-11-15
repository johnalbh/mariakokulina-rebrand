// @vitest-environment happy-dom
// El modo edición de punta a punta (src/scripts/inline-edit/editor.ts y compañía) con el servidor simulado:
// sesión, carga, edición en la página, ficha de idiomas, guardar, conflictos, deshacer y salir.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  $, PENDING_KEY, TOKEN_KEY, actionButtons, bar, barCount, barMessage, beforeInput, boot, button, click, fakeServer,
  jsonReply, key, panel, paste, pointerDown, settle, type, typeInPanel,
} from './helpers';

type Booted = Awaited<ReturnType<typeof boot>>;
let server: ReturnType<typeof fakeServer>;
let ctx: Booted | undefined;

const start = async (opts: Parameters<typeof boot>[0] = {}) => (ctx = await boot(opts));
const storedPending = () => JSON.parse(localStorage.getItem(PENDING_KEY) ?? '{}');
const h1 = () => $('h1');
const save = async () => {
  click(button('Guardar'));
  await settle();
};

beforeEach(() => { server = fakeServer(); });
afterEach(() => {
  ctx?.editor.stop();
  ctx = undefined;
});

describe('arranque', () => {
  it('prepara la página: modo marcado en la pestaña, sin ?editar en la URL, todo visible', async () => {
    await start();
    expect(document.body.classList.contains('mk-editing')).toBe(true);
    expect(sessionStorage.getItem('mk-edit')).toBe('1');
    expect(location.pathname + location.search).toBe('/es/?ref=ig');
    expect(h1().classList.contains('is-visible')).toBe(true);
    expect($<HTMLDetailsElement>('#faq').open).toBe(true);
    expect($('#card').draggable).toBe(false);
    expect($('#logo').draggable).not.toBe(false);
  });

  it('pide los archivos de la página una vez cada uno, con el token', async () => {
    await start();
    const [load] = server.requests;
    expect(load).toMatchObject({ method: 'GET', path: '/api/admin/content', auth: 'Bearer token-valido' });
    expect(fetch).toHaveBeenCalledWith('/api/admin/content?files=home,testimonials', expect.anything());
    expect(barMessage()).toBe('Pulsa cualquier texto con borde para cambiarlo.');
    expect(barCount()).toBe('Sin cambios');
    expect(document.body.classList.contains('mk-ready')).toBe(true);
  });

  it('repinta con la última versión guardada (puede ser más nueva que la página publicada)', async () => {
    (server.docs.home as { hero: { title: { es: string } } }).hero.title.es = 'Recién *guardado*\nen GitHub';
    await start();
    expect(h1().innerHTML).toBe('Recién <em>guardado</em><br>en GitHub');
    expect($('#card span').innerHTML).toBe('Bodas');
  });

  it('el enlace de Keystatic va al archivo principal de la página (no a testimonios)', async () => {
    await start();
    expect($<HTMLAnchorElement>('.mk-bar-link').getAttribute('href')).toBe('/keystatic/singleton/home');
  });

  it('una página sin textos editables lo dice y no pide nada', async () => {
    await start({ html: '<p>Sin CMS</p>' });
    expect(server.requests).toEqual([]);
    expect(barMessage()).toBe('En esta página no hay textos editables. Prueba en Inicio, Bodas o una ciudad.');
    expect($<HTMLAnchorElement>('.mk-bar-link').getAttribute('href')).toBe('/keystatic');
  });

  it('el aviso guardado antes de recargar se enseña una vez', async () => {
    await start({ flash: 'Guardado ✓ en los archivos del proyecto.' });
    expect(barMessage()).toBe('Guardado ✓ en los archivos del proyecto.');
    expect(sessionStorage.getItem('mk-edit-flash')).toBeNull();
  });

  it('quita los pendientes que ya están guardados (Vite recargó justo al guardar) y conserva el resto', async () => {
    await start({
      pending: {
        home: { 'hero.title': { es: { value: 'En el *idioma* de tus emociones', base: 'Antes' } } },
        'cities/malaga': { intro: { es: { value: 'De otra página', base: 'x' } } },
      },
    });
    expect(storedPending()).toEqual({ 'cities/malaga': { intro: { es: { value: 'De otra página', base: 'x' } } } });
    expect(barCount()).toBe('1 cambio sin guardar');
  });
});

describe('sesión', () => {
  it('sin sesión pide la contraseña y no carga nada', async () => {
    await start({ token: '' });
    expect(bar().classList.contains('is-login')).toBe(true);
    expect($('.mk-bar-login')).toBeTruthy();
    expect(barMessage()).toBe('Entra con la contraseña del panel para editar los textos.');
    expect(server.requests).toEqual([]);
  });

  it('contraseña incorrecta → el error en la barra; correcta → guarda el token y carga', async () => {
    await start({ token: '' });
    const form = $<HTMLFormElement>('.mk-bar-login');
    $<HTMLInputElement>('.mk-bar-login input').value = 'mal';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    expect(barMessage()).toBe('Contraseña incorrecta');
    expect(bar().dataset.tone).toBe('err');

    $<HTMLInputElement>('.mk-bar-login input').value = 'admin';
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    await settle();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBe('token-nuevo');
    expect(bar().classList.contains('is-login')).toBe(false);
    expect($('.mk-bar-editor')).toBeTruthy();
    expect(server.requests.map((r) => `${r.method} ${r.path}`)).toEqual(['POST /api/admin/login', 'POST /api/admin/login', 'GET /api/admin/content']);
  });

  it('un token caducado (401 al cargar) se borra y se pide entrar', async () => {
    await start({ token: 'caducado' });
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(bar().classList.contains('is-login')).toBe(true);
  });
});

describe('si la carga falla', () => {
  beforeEach(() => { server.onLoad = () => jsonReply({ error: 'GitHub no respondió bien (500).' }, 502); });

  it('lo dice y los clics no editan (la página sigue funcionando)', async () => {
    await start();
    expect(barMessage()).toBe('No se pudieron cargar los textos: GitHub no respondió bien (500).');
    const e = click(h1());
    expect(e.defaultPrevented).toBe(false);
    expect(h1().hasAttribute('contenteditable')).toBe(false);
    expect(document.body.classList.contains('mk-ready')).toBe(false);
  });

  it('sin red, el aviso es comprensible (no «Failed to fetch»)', async () => {
    server.onLoad = () => { throw new TypeError('Failed to fetch'); };
    await start();
    expect(barMessage()).toBe('No se pudieron cargar los textos: No hay conexión con el servidor. Revisa internet e inténtalo de nuevo.');
  });

  it('«Deshacer todo» pide confirmación si hay cambios de otras páginas y no deja la página en blanco', async () => {
    const other = { 'cities/malaga': { intro: { es: { value: 'Mío', base: 'x' } } } };
    await start({ pending: other });
    expect(barCount()).toBe('1 cambio sin guardar');
    click(button('Deshacer todo'));
    expect(storedPending()).toEqual(other);
    expect(button('¿Seguro? Pulsa otra vez')).toBeTruthy();
    expect(h1().innerHTML).toBe('En el <em>idioma</em> de tus emociones');
  });

  it('sin la versión guardada, deshacer no repinta: los textos de la página siguen ahí', async () => {
    await start();
    click(button('Deshacer todo'));
    expect(barMessage()).toBe('Cambios deshechos: todo vuelve a como estaba guardado.');
    expect(h1().innerHTML).toBe('En el <em>idioma</em> de tus emociones');
    expect($('#copy').innerHTML).toBe('Lo que sienten');
  });
});

describe('editar en la página', () => {
  it('un clic edita el texto en crudo, con la ficha de los otros idiomas', async () => {
    const { placeCaret } = await start();
    const e = click(h1(), { clientX: 40, clientY: 12 });
    expect(e.defaultPrevented).toBe(true);
    expect(h1().getAttribute('contenteditable')).toBe('plaintext-only');
    expect(h1().classList.contains('mk-active')).toBe(true);
    expect(h1().textContent).toBe('En el *idioma* de tus emociones');
    expect(placeCaret).toHaveBeenCalledWith(h1(), 40, 12);
    expect(panel().hidden).toBe(false);
    expect($('.mk-panel-title').textContent).toBe('Portada · Título');
    expect($('.mk-panel-hint').textContent).toContain('*asteriscos*');
    expect([...panel().querySelectorAll('textarea')].map((t) => [t.lang, t.value])).toEqual([
      ['en', 'In the *language* of your emotions'],
      ['uk', ''],
    ]);
    expect($('.mk-panel textarea[lang="uk"]').closest('label')!.querySelector<HTMLElement>('.mk-panel-missing')!.hidden).toBe(false);
  });

  it('escribir deja el cambio pendiente (con la base guardada) y repinta las otras copias del texto', async () => {
    await start();
    const footer = $('#copy');
    click($('#faq summary span'));
    type($('#faq summary span'), 'Lo que *sienten*  ');
    expect(storedPending()).toEqual({ testimonials: { title: { es: { value: 'Lo que *sienten*', base: 'Lo que sienten' } } } });
    expect(footer.innerHTML).toBe('Lo que *sienten*');
    expect(footer.classList.contains('mk-dirty')).toBe(true);
    expect(barCount()).toBe('1 cambio sin guardar');
    expect(button('Guardar').disabled).toBe(false);
  });

  it('volver a escribir lo guardado deja de estar pendiente', async () => {
    await start();
    click(h1());
    type(h1(), 'Otro');
    type(h1(), 'En el *idioma* de tus emociones');
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
    expect(barCount()).toBe('Sin cambios');
    expect(h1().classList.contains('mk-dirty')).toBe(false);
  });

  it('pulsar fuera termina: el texto vuelve a pintarse con formato', async () => {
    await start();
    click(h1());
    type(h1(), 'Nuevo *título*');
    pointerDown($('header'));
    expect(h1().hasAttribute('contenteditable')).toBe(false);
    expect(h1().classList.contains('mk-active')).toBe(false);
    expect(h1().innerHTML).toBe('Nuevo <em>título</em>');
    expect(panel().hidden).toBe(true);
  });

  it('pulsar en la ficha, la barra o el propio texto no termina la edición', async () => {
    await start();
    click(h1());
    for (const el of [panel(), bar(), h1()]) pointerDown(el);
    expect(h1().getAttribute('contenteditable')).toBe('plaintext-only');
  });

  it('Intro: en una línea termina; en un título parte la línea', async () => {
    const { insertText } = await start();
    click($('#cardTitle'));
    expect(beforeInput($('#cardTitle'), 'insertParagraph').defaultPrevented).toBe(true);
    expect($('#cardTitle').hasAttribute('contenteditable')).toBe(false);
    expect(insertText).not.toHaveBeenCalled();

    click(h1());
    expect(beforeInput(h1(), 'insertLineBreak').defaultPrevented).toBe(true);
    expect(insertText).toHaveBeenCalledWith('\n');
    expect(h1().hasAttribute('contenteditable')).toBe(true);
  });

  it('no deja soltar ni dar formato (negrita…); escribir normal sí', async () => {
    await start();
    click(h1());
    expect(beforeInput(h1(), 'insertFromDrop').defaultPrevented).toBe(true);
    expect(beforeInput(h1(), 'formatBold').defaultPrevented).toBe(true);
    expect(beforeInput(h1(), 'insertText').defaultPrevented).toBe(false);
  });

  it('Esc deshace lo escrito en ese texto y termina', async () => {
    await start({ pending: { home: { 'hero.title': { es: { value: 'Pendiente de antes', base: 'En el *idioma* de tus emociones' } } } } });
    click(h1());
    expect(h1().textContent).toBe('Pendiente de antes');
    type(h1(), 'Algo que no quiero');
    expect(key(h1(), 'Escape').defaultPrevented).toBe(true);
    expect(h1().hasAttribute('contenteditable')).toBe(false);
    expect(h1().innerHTML).toBe('Pendiente de antes');
    expect(storedPending().home['hero.title'].es.value).toBe('Pendiente de antes');
  });

  it('Esc sobre un texto sin cambios no deja nada pendiente', async () => {
    await start();
    click(h1());
    type(h1(), 'x');
    key(h1(), 'Escape');
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
    expect(barCount()).toBe('Sin cambios');
  });

  it('las teclas mientras se escribe no llegan a carruseles ni acordeones', async () => {
    await start();
    const listener = vi.fn();
    window.addEventListener('keydown', listener);
    click(h1());
    key(h1(), 'ArrowRight');
    expect(listener).not.toHaveBeenCalled();
    key($('header'), 'ArrowRight');
    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener('keydown', listener);
  });

  it('pegar entra como texto sin formato; en una línea, sin saltos', async () => {
    const { insertText } = await start();
    click($('#cardTitle'));
    expect(paste($('#cardTitle'), 'Bodas\n  en la playa\r\n').defaultPrevented).toBe(true);
    expect(insertText).toHaveBeenLastCalledWith('Bodas en la playa ');
    click($('[data-cms="home:about.body"]'));
    paste($('[data-cms="home:about.body"]'), 'Uno\n\nDos');
    expect(insertText).toHaveBeenLastCalledWith('Uno\n\nDos');
  });

  it('los saltos que cuela el navegador (<br>, <div>) cuentan como líneas', async () => {
    await start();
    const body = $('[data-cms="home:about.body"]');
    click(body);
    body.innerHTML = 'Uno.<div><br></div><div>Dos <b>y</b> tres.</div>';
    body.dispatchEvent(new Event('input', { bubbles: true }));
    expect(storedPending().home['about.body'].es.value).toBe('Uno.\n\nDos y tres.');
  });

  it('las tarjetas no abren su enlace (aviso); los demás enlaces sí', async () => {
    await start();
    const e = click($('#cardImg'));
    expect(e.defaultPrevented).toBe(true);
    expect(barMessage()).toContain('las tarjetas no abren su enlace');
    expect(click($('#logo')).defaultPrevented).toBe(false);
  });

  it('un texto dentro de un acordeón se edita sin abrir/cerrar el acordeón', async () => {
    await start();
    const summaryText = $('#faq summary span');
    expect(click(summaryText).defaultPrevented).toBe(true);
    expect(summaryText.getAttribute('contenteditable')).toBe('plaintext-only');
  });
});

describe('ficha de idiomas', () => {
  it('cambiar otro idioma lo deja pendiente sin tocar el que se ve', async () => {
    await start();
    click(h1());
    typeInPanel('uk', 'Мовою *ваших* емоцій');
    expect(storedPending()).toEqual({ home: { 'hero.title': { uk: { value: 'Мовою *ваших* емоцій', base: '' } } } });
    expect(h1().classList.contains('mk-dirty')).toBe(true);
    expect($('.mk-panel textarea[lang="uk"]').closest('label')!.querySelector<HTMLElement>('.mk-panel-missing')!.hidden).toBe(true);
    expect(barCount()).toBe('1 cambio sin guardar');
  });

  it('en un texto de una línea, la ficha no admite saltos', async () => {
    await start();
    click($('#cardTitle'));
    const ta = typeInPanel('en', 'Wed\ndings');
    expect(ta.value).toBe('Wed dings');
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    ta.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
  });

  it('en una página en un idioma sin traducir se ve el español y se escribe encima', async () => {
    await start({ lang: 'uk' });
    expect(h1().innerHTML).toBe('En el <em>idioma</em> de tus emociones');
    click(h1());
    expect(h1().textContent).toBe('En el *idioma* de tus emociones');
    expect($('.mk-panel-note').textContent).toBe('Aún no está en Українська: ahora se ve el español. Escribe encima la traducción.');
    expect([...panel().querySelectorAll('textarea')].map((t) => t.lang)).toEqual(['es', 'en']);
    type(h1(), 'Мовою *емоцій*');
    expect(storedPending().home['hero.title'].uk).toEqual({ value: 'Мовою *емоцій*', base: '' });
  });
});

describe('guardar', () => {
  const editTitle = async (text = 'Nuevo *título*') => {
    click(h1());
    type(h1(), text);
  };

  it('envía los pendientes con su base y, si va bien, deja todo limpio', async () => {
    await start();
    await editTitle();
    await save();
    expect(server.saves()[0].body).toEqual({
      changes: [{ file: 'home', path: 'hero.title', lang: 'es', value: 'Nuevo *título*', base: 'En el *idioma* de tus emociones' }],
      force: false,
    });
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
    expect(barCount()).toBe('Sin cambios');
    expect(h1().innerHTML).toBe('Nuevo <em>título</em>');
    expect(h1().classList.contains('mk-dirty')).toBe(false);
    expect(barMessage()).toBe('Guardado ✓ en los archivos del proyecto.');
    expect(bar().dataset.tone).toBe('ok');
  });

  it('en local guarda el aviso para después de la recarga de Vite', async () => {
    await start();
    await editTitle();
    await save();
    expect(sessionStorage.getItem('mk-edit-flash')).toBe('Guardado ✓ en los archivos del proyecto.');
  });

  it('con GitHub no guarda el aviso: no hay recarga y saldría otra vez en la página siguiente', async () => {
    server.backend = 'github';
    await start();
    await editTitle();
    await save();
    expect(barMessage()).toBe('Guardado ✓ La web pública se actualiza sola en 1–2 minutos.');
    expect(sessionStorage.getItem('mk-edit-flash')).toBeNull();
  });

  it('lo guardado pasa a ser la base: un cambio posterior compara con ello', async () => {
    await start();
    await editTitle('Uno');
    await save();
    await editTitle('Dos');
    expect(storedPending().home['hero.title'].es).toEqual({ value: 'Dos', base: 'Uno' });
  });

  it('solo deja de estar pendiente lo que se envió tal cual (otra pestaña cambió algo mientras se guardaba)', async () => {
    const { store } = await start();
    await editTitle('Enviado');
    server.onSave = () => {
      store.set('home', 'hero.title', 'es', 'Escrito mientras tanto', 'En el *idioma* de tus emociones');
      store.set('testimonials', 'title', 'en', 'Kind words', 'What clients feel');
      return jsonReply({ ok: true, changed: true, backend: 'local', commit: null });
    };
    await save();
    expect(storedPending()).toEqual({
      home: { 'hero.title': { es: { value: 'Escrito mientras tanto', base: 'Enviado' } } },
      testimonials: { title: { en: { value: 'Kind words', base: 'What clients feel' } } },
    });
    expect(barCount()).toBe('2 cambios sin guardar');
  });

  it('si ya estaba así, lo dice', async () => {
    server.onSave = () => jsonReply({ ok: true, changed: false, backend: 'local', commit: null });
    await start();
    await editTitle();
    await save();
    expect(barMessage()).toBe('Ya estaba así: no había nada nuevo que guardar.');
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('mientras guarda: botón ocupado y no se puede empezar a editar', async () => {
    let finish!: (r: Response) => void;
    server.onSave = () => new Promise((resolve) => { finish = resolve; });
    await start();
    await editTitle();
    click(button('Guardar'));
    await settle();
    expect(button('Guardando…').disabled).toBe(true);
    expect(h1().hasAttribute('contenteditable')).toBe(false);
    click(h1());
    expect(h1().hasAttribute('contenteditable')).toBe(false);
    click(button('Guardando…'));
    finish(jsonReply({ ok: true, changed: true, backend: 'local', commit: null }));
    await settle();
    expect(server.saves()).toHaveLength(1);
    expect(button('Guardar').disabled).toBe(true);
  });

  it('el español vacío no se envía: se marca y se puede descartar ese cambio', async () => {
    await start();
    click($('#cardTitle'));
    type($('#cardTitle'), '   ');
    await editTitle('Este sí');
    await save();
    expect(server.saves()).toEqual([]);
    expect(barMessage()).toBe('El texto en español no puede quedar vacío (marcado en rojo)');
    expect($('#cardTitle').classList.contains('mk-conflict')).toBe(true);

    click(button('Descartar ese cambio'));
    expect($('#cardTitle').classList.contains('mk-conflict')).toBe(false);
    expect($('#cardTitle').innerHTML).toBe('Bodas');
    expect(Object.keys(storedPending())).toEqual(['home']);
    expect(barCount()).toBe('1 cambio sin guardar');
    expect(barMessage()).toBe('Pulsa cualquier texto con borde para cambiarlo.');
  });

  it('400 de un texto concreto (p. ej. borrado en Keystatic): se marca y se puede descartar', async () => {
    server.onSave = () => jsonReply({ error: 'Ese texto ya no existe en la web (quizá se movió o borró en Keystatic).', change: { file: 'home', path: 'hero.title', lang: 'es' } }, 400);
    await start();
    await editTitle();
    await save();
    expect(barMessage()).toBe('Ese texto ya no existe en la web (quizá se movió o borró en Keystatic). (marcado en rojo)');
    expect(h1().classList.contains('mk-conflict')).toBe(true);
    click(button('Descartar ese cambio'));
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('409: marca los textos y Maria elige «Los míos» (se guarda forzando)', async () => {
    server.onSave = (body) => (body.force
      ? jsonReply({ ok: true, changed: true, backend: 'local', commit: null })
      : jsonReply({ error: 'conflict', conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'De *Keystatic*' }] }, 409));
    await start();
    await editTitle();
    await save();
    expect(barMessage()).toBe('Un texto cambió en Keystatic mientras editabas (marcados en rojo). ¿Cuál se queda?');
    expect(bar().dataset.tone).toBe('warn');
    expect(actionButtons()).toEqual(['Los míos', 'Los de Keystatic']);
    expect(h1().classList.contains('mk-conflict')).toBe(true);

    click(button('Los míos'));
    await settle();
    expect(server.saves().map((r) => r.body!.force)).toEqual([false, true]);
    expect(h1().classList.contains('mk-conflict')).toBe(false);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('409: «Los de Keystatic» descarta los míos en conflicto, enseña su versión y guarda el resto', async () => {
    server.onSave = (body) => ((body.changes as unknown[]).length > 1
      ? jsonReply({ error: 'conflict', conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'De *Keystatic*' }] }, 409)
      : jsonReply({ ok: true, changed: true, backend: 'local', commit: null }));
    await start();
    await editTitle();
    click($('#cardTitle'));
    type($('#cardTitle'), 'Bodas y elopements');
    await save();
    expect(barMessage()).toContain('Un texto cambió');

    click(button('Los de Keystatic'));
    await settle();
    expect(h1().innerHTML).toBe('De <em>Keystatic</em>');
    expect(server.saves()[1].body!.changes).toEqual([expect.objectContaining({ path: 'services.items.0.title', value: 'Bodas y elopements' })]);
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
  });

  it('409 con un solo cambio: «Los de Keystatic» y listo', async () => {
    server.onSave = () => jsonReply({ error: 'conflict', conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'De Keystatic' }] }, 409);
    await start();
    await editTitle();
    await save();
    click(button('Los de Keystatic'));
    expect(barMessage()).toBe('Listo: se queda la versión de Keystatic.');
    expect(h1().innerHTML).toBe('De Keystatic');
    expect(server.saves()).toHaveLength(1);
  });

  it('varios conflictos: el aviso los cuenta', async () => {
    server.onSave = () => jsonReply({ error: 'conflict', conflicts: [
      { file: 'home', path: 'hero.title', lang: 'es', current: 'a' },
      { file: 'testimonials', path: 'title', lang: 'es', current: 'b' },
    ] }, 409);
    await start();
    await editTitle();
    await save();
    expect(barMessage()).toBe('2 textos cambiaron en Keystatic mientras editabas (marcados en rojo). ¿Cuál se queda?');
    expect($('#copy').classList.contains('mk-conflict')).toBe(true);
  });

  it('sesión caducada al guardar: pide entrar y los cambios siguen ahí', async () => {
    server.onSave = () => jsonReply({ error: 'No autorizado' }, 401);
    await start();
    await editTitle();
    await save();
    expect(sessionStorage.getItem(TOKEN_KEY)).toBeNull();
    expect(bar().classList.contains('is-login')).toBe(true);
    expect(barMessage()).toBe('La sesión ha caducado. Vuelve a entrar: tus cambios siguen aquí.');
    expect(storedPending().home['hero.title'].es.value).toBe('Nuevo *título*');
  });

  it('otro fallo del servidor: su mensaje, y los cambios se quedan pendientes', async () => {
    server.onSave = () => jsonReply({ error: 'GitHub no aceptó el guardado (401). Avisa a John; tus cambios siguen aquí.' }, 502);
    await start();
    await editTitle();
    await save();
    expect(barMessage()).toBe('GitHub no aceptó el guardado (401). Avisa a John; tus cambios siguen aquí.');
    expect(bar().dataset.tone).toBe('err');
    expect(barCount()).toBe('1 cambio sin guardar');
    expect(button('Guardar').disabled).toBe(false);
  });

  it('sin red: aviso comprensible y los cambios se quedan', async () => {
    server.onSave = () => { throw new TypeError('Failed to fetch'); };
    await start();
    await editTitle();
    await save();
    expect(barMessage()).toBe('No hay conexión con el servidor. Revisa internet e inténtalo de nuevo.');
    expect(barCount()).toBe('1 cambio sin guardar');
  });

  it('sin almacén de escritura (producción sin token) Guardar queda desactivado', async () => {
    server.backend = 'readonly';
    await start();
    expect(barMessage()).toBe('Aquí aún no se puede guardar: falta conectar GitHub (GITHUB_CONTENT_TOKEN). Mientras, usa Keystatic.');
    await editTitle();
    expect(barCount()).toBe('1 cambio sin guardar');
    expect(button('Guardar').disabled).toBe(true);
    expect(button('Guardar').title).toBe('Guardar no está disponible');
  });
});

describe('deshacer todo y salir', () => {
  it('«Deshacer todo» pide confirmación, vuelve a lo guardado y quita las marcas rojas', async () => {
    server.onSave = () => jsonReply({ error: 'conflict', conflicts: [{ file: 'home', path: 'hero.title', lang: 'es', current: 'x' }] }, 409);
    await start();
    click(h1());
    type(h1(), 'Mío');
    await save();
    expect(h1().classList.contains('mk-conflict')).toBe(true);

    click(button('Deshacer todo'));
    expect(localStorage.getItem(PENDING_KEY)).not.toBeNull();
    click(button('¿Seguro? Pulsa otra vez'));
    expect(localStorage.getItem(PENDING_KEY)).toBeNull();
    expect(h1().innerHTML).toBe('En el <em>idioma</em> de tus emociones');
    expect(h1().classList.contains('mk-conflict')).toBe(false);
    expect(h1().classList.contains('mk-dirty')).toBe(false);
    expect(barMessage()).toBe('Cambios deshechos: todo vuelve a como estaba guardado.');
    expect(actionButtons()).toEqual([]);
  });

  it('«Salir» sin cambios quita el modo de la pestaña y recarga', async () => {
    const { reload } = await start();
    click(h1());
    click(button('Salir'));
    expect(sessionStorage.getItem('mk-edit')).toBeNull();
    expect(h1().hasAttribute('contenteditable')).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('«Salir» con cambios avisa primero (se quedan en el navegador)', async () => {
    const { reload } = await start();
    click(h1());
    type(h1(), 'Mío');
    click(button('Salir'));
    expect(reload).not.toHaveBeenCalled();
    click(button('Queda 1 cambio sin guardar (se quedan en este navegador). ¿Salir?'));
    expect(reload).toHaveBeenCalledTimes(1);
    expect(storedPending().home['hero.title'].es.value).toBe('Mío');
  });
});

describe('dos pestañas', () => {
  it('lo que guarda otra pestaña en pendientes se ve aquí (texto, marca y contador)', async () => {
    await start();
    const other = { testimonials: { title: { es: { value: 'Desde otra pestaña', base: 'Lo que sienten' } } } };
    localStorage.setItem(PENDING_KEY, JSON.stringify(other));
    window.dispatchEvent(new StorageEvent('storage', { key: PENDING_KEY }));
    expect(barCount()).toBe('1 cambio sin guardar');
    expect($('#copy').innerHTML).toBe('Desde otra pestaña');
    expect($('#copy').classList.contains('mk-dirty')).toBe(true);
  });

  it('no repinta el texto que se está escribiendo', async () => {
    await start();
    click(h1());
    type(h1(), 'Escribiendo *aquí*');
    localStorage.setItem(PENDING_KEY, JSON.stringify({ home: { 'hero.title': { es: { value: 'Otra', base: 'x' } } } }));
    window.dispatchEvent(new StorageEvent('storage', { key: PENDING_KEY }));
    expect(h1().textContent).toBe('Escribiendo *aquí*');
  });
});
