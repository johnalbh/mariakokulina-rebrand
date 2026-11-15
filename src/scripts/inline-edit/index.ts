// MODO EDICIÓN DE LA WEB (?editar): Maria pulsa un texto de la página y lo cambia ahí mismo.
// Solo textos que ya existen (elementos con data-cms, ver <CmsText>): no se tocan bloques, orden, diseño ni fotos.
// Escribe en los mismos content/*.yaml que Keystatic (vía /api/admin/content). Lo carga src/scripts/site.ts
// con import() dinámico: los visitantes nunca descargan este código.
//
//   editor.ts  arranque, sesión y carga        inline.ts  edición en la página (clic, Intro, Esc, pegar)
//   save.ts    guardar y conflictos            values.ts  valor guardado → pendiente → visible
//   store.ts   pendientes (localStorage)       page.ts    pintar los textos y sus marcas
//   bar.ts · panel.ts  barra y ficha de idiomas   api.ts  servidor   browser.ts  APIs del navegador
//   field.ts · text.ts · dom.ts · storage.ts  ayudantes
// Los estilos van como texto (?inline) y se inyectan aquí: con un `import './inline-edit.css'` normal, Astro
// enlazaría esa hoja en TODAS las páginas aunque el editor no se cargue.
import styles from './inline-edit.css?inline';
import { editableLang, startEditor } from './editor';

const lang = editableLang(document.documentElement.lang, location.pathname);
if (lang) {
  document.head.append(Object.assign(document.createElement('style'), { id: 'mk-edit-styles', textContent: styles }));
  startEditor(lang);
}
