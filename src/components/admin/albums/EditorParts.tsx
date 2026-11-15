// Piezas del editor de álbumes (AlbumEditor.tsx) que solo pintan: datos del álbum, portada,
// zona para soltar fotos, progreso de la subida, barra «Cambios sin guardar» y pasos para publicar.
import type { ReactNode, RefObject } from 'react';
import { LANGS, LANG_META, type Lang } from '../../../i18n';
import { CATEGORIES, slugDraft, slugify, type Album, type AlbumCategory, type AlbumPhoto } from '../../../lib/albums/types';
import { CAT_ES } from './helpers';
import type { PendingPhoto } from './PhotoGrid';
import { Field, Switch } from './ui';

/** Título por defecto de un álbum recién creado: no cuenta como «nombre puesto». */
const PLACEHOLDER_TITLE = 'Nuevo álbum';

type TextKey = 'title' | 'location' | 'date';

/** Bloque 1: nombre, lugar y fecha por idioma, categoría, visible/oculto y dirección web. */
export function AlbumDetails({ album, lang, onLang, onChange, canWrite }: {
  album: Album; lang: Lang; onLang(l: Lang): void; onChange(patch: Partial<Album>): void; canWrite: boolean;
}) {
  // Español = campos base; los demás idiomas van en i18n y, vacíos, caen al español.
  const value = (k: TextKey) => (lang === 'es' ? album[k] : album.i18n?.[lang]?.[k] ?? '');
  const setValue = (k: TextKey, v: string) => {
    if (lang === 'es') return onChange({ [k]: v } as Partial<Album>);
    onChange({ i18n: { ...(album.i18n ?? {}), [lang]: { ...(album.i18n?.[lang] ?? {}), [k]: v } } });
  };
  const inSpanish = (v: string) => (v ? `En español: ${v}` : '');
  const slug = slugify(album.slug || album.title);

  return (
    <section className="adm-card">
      <h2 className="adm-h2"><span className="adm-num">1</span> Datos del álbum</h2>
      <div className="adm-langtabs" role="tablist" aria-label="Idioma de los textos">
        {LANGS.map((code) => (
          <button key={code} type="button" role="tab" aria-selected={lang === code} className={`adm-langtab${lang === code ? ' is-on' : ''}`} onClick={() => onLang(code)}>
            {LANG_META[code].name}{code === 'es' && ' (principal)'}
          </button>
        ))}
      </div>
      {lang !== 'es' && <p className="adm-note">Traducción opcional. Lo que dejes vacío se muestra en español.</p>}

      <Field label="Nombre del álbum" help="Así se verá en la web. Ej.: «Boda de Ana y Luis».">
        <input autoComplete="off" data-1p-ignore value={value('title')} onChange={(e) => setValue('title', e.target.value)} placeholder={lang === 'es' ? 'Ej.: Boda de Ana y Luis' : `En español: ${album.title}`} />
      </Field>
      <div className="adm-row">
        <Field label="Lugar" help="Ciudad o sitio. Ej.: «Marbella». Ayuda a salir en Google.">
          <input autoComplete="off" data-1p-ignore value={value('location')} onChange={(e) => setValue('location', e.target.value)} placeholder={lang === 'es' ? 'Ej.: Marbella' : inSpanish(album.location)} />
        </Field>
        <Field label="Fecha (opcional)" help="Como quieras: «Junio 2026».">
          <input autoComplete="off" data-1p-ignore value={value('date')} onChange={(e) => setValue('date', e.target.value)} placeholder={lang === 'es' ? 'Ej.: Junio 2026' : inSpanish(album.date)} />
        </Field>
      </div>
      {lang === 'es' && (
        <Field label="Categoría" help="La pestaña del portafolio donde aparece.">
          <select value={album.category} onChange={(e) => onChange({ category: e.target.value as AlbumCategory })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_ES[c]}</option>)}
          </select>
        </Field>
      )}

      <Switch
        checked={album.published}
        onChange={(v) => onChange({ published: v })}
        on="Visible en la web"
        off="Oculto (borrador)"
        disabled={!canWrite}
        help={album.published
          ? (album.photos.length ? 'Todo el mundo lo verá en el portafolio al guardar.' : 'Saldrá en la web en cuanto tenga fotos.')
          : 'Solo lo ves tú aquí. Actívalo cuando esté listo.'}
      />

      <details className="adm-advanced">
        <summary>Opciones avanzadas</summary>
        <Field label="Dirección web" help={<>Se crea sola a partir del nombre: mariakokulina.com/es/portafolio/<b>{slug}</b>. No la cambies si el álbum ya está publicado: los enlaces que hayas compartido dejarían de funcionar.</>}>
          <input autoComplete="off" data-1p-ignore value={album.slug} onChange={(e) => onChange({ slug: slugDraft(e.target.value) })} placeholder={slugify(album.title)} />
        </Field>
      </details>
    </section>
  );
}

export function CoverCard({ photo }: { photo: AlbumPhoto | undefined }) {
  return (
    <section className="adm-card adm-cover-card">
      <h2 className="adm-h2">Portada</h2>
      {photo
        ? <img className="adm-cover" src={photo.mid ?? photo.thumb} alt="" />
        : <div className="adm-cover adm-cover--empty">Aquí verás la portada</div>}
      <p className="adm-muted">La foto que se ve en el portafolio. Cámbiala con la <b>★</b> de cualquier foto.</p>
    </section>
  );
}

type FileInputProps = { inputRef: RefObject<HTMLInputElement>; canWrite: boolean; onFiles(files: FileList | null): void };

const FileInput = ({ inputRef, canWrite, onFiles }: FileInputProps) => (
  <input ref={inputRef} type="file" accept="image/*" multiple hidden disabled={!canWrite} onChange={(e) => onFiles(e.target.files)} />
);

/** Botón «Añadir fotos» (cuando el álbum ya tiene alguna). */
export function AddPhotosButton(props: FileInputProps) {
  return (
    <label className={`btn btn-secondary adm-upload${!props.canWrite ? ' is-disabled' : ''}`}>
      ＋ Añadir fotos
      <FileInput {...props} />
    </label>
  );
}

/** Zona grande para el álbum vacío: soltar o hacer clic para elegir. */
export function Dropzone(props: FileInputProps) {
  return (
    <label className={`adm-dropzone${!props.canWrite ? ' is-disabled' : ''}`}>
      <FileInput {...props} />
      <span className="adm-dropzone-icon" aria-hidden>↑</span>
      <b>Arrastra aquí las fotos desde tu carpeta</b>
      <span>o haz clic para elegirlas. Puedes elegir muchas a la vez.</span>
      <small>Da igual el tamaño: se reducen solas, sin filtros, y se guardan al terminar.</small>
    </label>
  );
}

export function PhotosTip() {
  return (
    <p className="adm-tip">
      <b>Para ordenar, arrastra una foto</b> a su sitio (en el móvil: mantén pulsado y arrastra).
      {' '}<b>★</b> la pone de portada · <b>⇤</b> la pone la primera · <b>×</b> la quita.
      {' '}Para añadir más, suéltalas en cualquier parte de la pantalla.
    </p>
  );
}

export function UploadProgress({ pending }: { pending: PendingPhoto[] }) {
  const finished = pending.filter((p) => p.state === 'done' || p.state === 'error').length;
  const done = pending.filter((p) => p.state === 'done').length;
  return (
    <div className="adm-progress" role="progressbar" aria-valuemin={0} aria-valuemax={pending.length} aria-valuenow={finished}>
      <div className="adm-progress-bar" style={{ width: `${(finished / pending.length) * 100}%` }} />
      <span>Subiendo {done} de {pending.length}… No cierres esta pestaña.</span>
    </div>
  );
}

export function SaveBar({ dirty, saving, disabled, onDiscard, onSave }: { dirty: boolean; saving: boolean; disabled: boolean; onDiscard(): void; onSave(): void }) {
  return (
    <div className={`adm-savebar${dirty ? ' is-on' : ''}`} aria-hidden={!dirty}>
      <span><b>Tienes cambios sin guardar.</b> <span className="adm-muted">No se ven en la web hasta que guardes.</span></span>
      <span className="adm-savebar-actions">
        <button type="button" className="adm-link" tabIndex={dirty ? 0 : -1} onClick={onDiscard}>Descartar</button>
        <button type="button" className="btn btn-primary" tabIndex={dirty ? 0 : -1} disabled={disabled} onClick={onSave}>
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </button>
      </span>
    </div>
  );
}

export function DropOverlay({ title }: { title: string }) {
  return (
    <div className="adm-dropoverlay" aria-hidden>
      <div><span className="adm-dropzone-icon">↑</span><b>Suelta las fotos</b><span>para añadirlas a «{title}»</span></div>
    </div>
  );
}

/** Pasos «Para publicar este álbum», que se marcan solos. */
export function publishSteps(album: Album, live: boolean, dirty: boolean): { done: boolean; text: ReactNode }[] {
  return [
    { done: Boolean(album.title.trim()) && album.title !== PLACEHOLDER_TITLE, text: 'Ponle un nombre' },
    { done: Boolean(album.location.trim()), text: <>Escribe el <b>lugar</b> (ayuda a salir en Google)</> },
    { done: album.photos.length > 0, text: <>Sube las <b>fotos</b></> },
    { done: Boolean(album.coverId), text: <>Elige la <b>portada</b> con la ★</> },
    { done: live && !dirty, text: <>Activa <b>«Visible en la web»</b> y pulsa <b>Guardar</b></> },
  ];
}

export const stepsTitle = (live: boolean, allDone: boolean) =>
  !live ? 'Para publicar este álbum' : allDone ? '¡Perfecto! El álbum está en la web' : 'Ya está en la web. Para mejorarlo:';
