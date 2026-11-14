// Editor de un álbum, pensado para usarlo sin experiencia:
//   · pasos «Para publicar este álbum» que se marcan solos
//   · cada campo con una frase de ayuda y un ejemplo
//   · fotos: soltar en cualquier parte de la pantalla, miniaturas mientras suben, arrastrar para ordenar
//   · quitar una foto se puede deshacer; barra fija «Cambios sin guardar» abajo
import { useEffect, useRef, useState } from 'react';
import type { Lang } from '../../../i18n';
import { CATEGORIES, slugify, type Album, type AlbumCategory, type AlbumPhoto } from '../../../lib/albums/types';
import { albumAutoSnippet, albumChecks, albumFocus, albumPath } from '../../../lib/seo/album';
import { pageUrl } from '../../../lib/seo/urls';
import SnippetEditor from '../../seo/SnippetEditor';
import type { Flash } from '../useAdminSession';
import { CAT_ES } from './AlbumList';
import PhotoGrid, { type PendingPhoto } from './PhotoGrid';
import { Field, Steps, Switch } from './ui';
import { PARALLEL, byName, isImage, shrinkForUpload } from './upload';

const LANGS: { code: Lang; label: string }[] = [
  { code: 'es', label: 'Español' },
  { code: 'en', label: 'English' },
  { code: 'uk', label: 'Українська' },
];

type Api = (path: string, init?: RequestInit) => Promise<any>;

interface Props {
  album: Album;
  canWrite: boolean;
  api: Api;
  flash(kind: 'ok' | 'err', text: string, action?: NonNullable<Flash>['action']): void;
  /** Guarda en el servidor y actualiza la lista; devuelve el álbum guardado (o null si falló). */
  save(album: Album): Promise<Album | null>;
  onBack(): void;
}

const move = <T,>(list: T[], from: number, to: number) => {
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};

export default function AlbumEditor({ album, canWrite, api, flash, save, onBack }: Props) {
  const [edit, setEdit] = useState<Album>(album);
  const [saved, setSaved] = useState<Album>(album);
  const [lang, setLang] = useState<Lang>('es');
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [dropping, setDropping] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // Copia siempre actualizada: la subida (asíncrona) la lee al terminar para no pisar lo que se haya cambiado mientras tanto.
  const editRef = useRef(edit);
  editRef.current = edit;
  const savedRef = useRef(saved);
  savedRef.current = saved;

  const dirty = JSON.stringify(edit) !== JSON.stringify(saved);
  const uploading = pending.some((p) => p.state === 'waiting' || p.state === 'uploading');
  const set = (patch: Partial<Album>) => setEdit((e) => ({ ...e, ...patch }));

  // Avisar si se cierra la pestaña con cambios sin guardar o fotos subiéndose.
  useEffect(() => {
    if (!dirty && !uploading) return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, uploading]);

  const doSave = async (next = editRef.current, quiet = false) => {
    setSaving(true);
    const result = await save(next);
    setSaving(false);
    if (!result) return null;
    setSaved(result);
    setEdit(result);
    if (!quiet) flash('ok', result.published && result.photos.length ? 'Guardado. Ya está en la web.' : 'Guardado.');
    return result;
  };

  // ── Textos por idioma (es = campos base) ──
  type TxKey = 'title' | 'location' | 'date';
  const tx = (k: TxKey) => (lang === 'es' ? edit[k] : edit.i18n?.[lang]?.[k] ?? '');
  const setTx = (k: TxKey, v: string) => {
    if (lang === 'es') return set({ [k]: v } as Partial<Album>);
    set({ i18n: { ...(edit.i18n ?? {}), [lang]: { ...(edit.i18n?.[lang] ?? {}), [k]: v } } });
  };

  // ── Fotos ──
  const indexOf = (id: string) => edit.photos.findIndex((p) => p.id === id);
  const removePhoto = (id: string) => {
    const i = indexOf(id);
    const photo = edit.photos[i];
    const wasCover = edit.coverId === id;
    set({ photos: edit.photos.filter((p) => p.id !== id), coverId: wasCover ? null : edit.coverId });
    flash('ok', `Foto ${i + 1} quitada. Se borra al guardar.`, {
      label: 'Deshacer',
      run: () => {
        // Si entretanto se guardó, el archivo ya se borró del servidor: no se puede recuperar.
        if (!savedRef.current.photos.some((p) => p.id === id)) return flash('err', 'Ya se había guardado: esa foto está borrada. Vuelve a subirla si la quieres.');
        setEdit((e) => ({ ...e, photos: [...e.photos.slice(0, i), photo, ...e.photos.slice(i)], coverId: wasCover ? id : e.coverId }));
      },
    });
  };

  const upload = async (list: FileList | File[] | null) => {
    if (!list || !canWrite) return;
    const files = Array.from(list).filter(isImage).sort(byName);
    if (!files.length) return flash('err', 'Eso no parecen fotos. Elige archivos JPG o PNG.');
    const slug = edit.slug || slugify(edit.title);
    const items: PendingPhoto[] = files.map((f, k) => ({
      key: `${Date.now()}-${k}`,
      name: f.name,
      preview: /\.(heic|heif|tiff?)$/i.test(f.name) ? '' : URL.createObjectURL(f),
      state: 'waiting',
    }));
    setPending((p) => [...p, ...items]);
    const mark = (key: string, state: PendingPhoto['state']) => setPending((p) => p.map((x) => (x.key === key ? { ...x, state } : x)));

    const results: (AlbumPhoto | null)[] = new Array(files.length).fill(null);
    let next = 0;
    const worker = async () => {
      while (next < files.length) {
        const k = next++;
        mark(items[k].key, 'uploading');
        try {
          const body = await shrinkForUpload(files[k]);
          const fd = new FormData();
          fd.append('file', body, files[k].name.replace(/\.[^.]+$/, '') + '.jpg');
          fd.append('albumSlug', slug);
          results[k] = (await api('/api/admin/upload', { method: 'POST', body: fd })).photo;
          mark(items[k].key, 'done');
        } catch {
          mark(items[k].key, 'error');
        }
      }
    };
    await Promise.all(Array.from({ length: Math.min(PARALLEL, files.length) }, worker));

    const added = results.filter((p): p is AlbumPhoto => Boolean(p));
    const failed = files.length - added.length;
    if (added.length) {
      const latest = editRef.current;
      await doSave({ ...latest, photos: [...latest.photos, ...added], coverId: latest.coverId ?? added[0].id }, true);
    }
    const keys = new Set(items.map((x) => x.key));
    setPending((p) => p.filter((x) => !keys.has(x.key)));
    items.forEach((x) => x.preview && URL.revokeObjectURL(x.preview));
    if (fileRef.current) fileRef.current.value = '';
    if (failed) flash('err', `${added.length} foto${added.length === 1 ? '' : 's'} subida${added.length === 1 ? '' : 's'} y ${failed} con error. Vuelve a subir las que faltan.`);
    else flash('ok', `${added.length} foto${added.length === 1 ? '' : 's'} añadida${added.length === 1 ? '' : 's'} y guardada${added.length === 1 ? '' : 's'}.`);
  };

  // Soltar fotos en cualquier parte de la pantalla.
  useEffect(() => {
    if (!canWrite) return;
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; setDropping(true); };
    const over = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const leave = (e: DragEvent) => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) setDropping(false); };
    const drop = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; setDropping(false); upload(e.dataTransfer!.files); };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [canWrite, edit.slug, edit.title]);

  const back = () => {
    if (uploading) return flash('err', 'Espera a que terminen de subirse las fotos.');
    if (dirty && !window.confirm('Tienes cambios sin guardar. ¿Salir sin guardarlos?')) return;
    onBack();
  };

  const live = saved.published && saved.photos.length > 0;
  const steps = [
    { done: Boolean(edit.title.trim()) && edit.title !== 'Nuevo álbum', text: 'Ponle un nombre' },
    { done: Boolean(edit.location.trim()), text: <>Escribe el <b>lugar</b> (ayuda a salir en Google)</> },
    { done: edit.photos.length > 0, text: <>Sube las <b>fotos</b></> },
    { done: Boolean(edit.coverId), text: <>Elige la <b>portada</b> con la ★</> },
    { done: live && !dirty, text: <>Activa <b>«Visible en la web»</b> y pulsa <b>Guardar</b></> },
  ];
  const coverPhoto = edit.photos.find((p) => p.id === edit.coverId) ?? edit.photos[0];
  const url = (l: Lang) => pageUrl(l, albumPath({ slug: edit.slug || slugify(edit.title) }));

  return (
    <div className="adm-editor">
      <div className="adm-head">
        <div>
          <button type="button" className="adm-back" onClick={back}>← Todos los álbumes</button>
          <h1 className="adm-title">{edit.title || 'Álbum sin nombre'}</h1>
          <span className={`adm-pill${live ? ' is-live' : ''}`}>{live ? '● En la web' : '○ Oculto (borrador)'}</span>
        </div>
        <div className="adm-head-actions">
          {live && <a className="adm-link" href={`/es/portafolio/${saved.slug}`} target="_blank" rel="noopener">Ver en la web ↗</a>}
          <button className="btn btn-primary" disabled={!canWrite || saving || uploading || !dirty} onClick={() => doSave()}>
            {saving ? 'Guardando…' : dirty ? 'Guardar cambios' : '✓ Guardado'}
          </button>
        </div>
      </div>

      <Steps
        steps={steps}
        title={!live ? 'Para publicar este álbum' : steps.every((s) => s.done) ? '¡Perfecto! El álbum está en la web' : 'Ya está en la web. Para mejorarlo:'}
      />

      <div className="adm-grid">
        <section className="adm-card">
          <h2 className="adm-h2"><span className="adm-num">1</span> Datos del álbum</h2>
          <div className="adm-langtabs" role="tablist" aria-label="Idioma de los textos">
            {LANGS.map((l) => (
              <button key={l.code} type="button" role="tab" aria-selected={lang === l.code} className={`adm-langtab${lang === l.code ? ' is-on' : ''}`} onClick={() => setLang(l.code)}>
                {l.label}{l.code === 'es' && ' (principal)'}
              </button>
            ))}
          </div>
          {lang !== 'es' && <p className="adm-note">Traducción opcional. Lo que dejes vacío se muestra en español.</p>}

          <Field label="Nombre del álbum" help="Así se verá en la web. Ej.: «Boda de Ana y Luis».">
            <input autoComplete="off" data-1p-ignore value={tx('title')} onChange={(e) => setTx('title', e.target.value)} placeholder={lang === 'es' ? 'Ej.: Boda de Ana y Luis' : `En español: ${edit.title}`} />
          </Field>
          <div className="adm-row">
            <Field label="Lugar" help="Ciudad o sitio. Ej.: «Marbella». Ayuda a salir en Google.">
              <input autoComplete="off" data-1p-ignore value={tx('location')} onChange={(e) => setTx('location', e.target.value)} placeholder={lang === 'es' ? 'Ej.: Marbella' : edit.location ? `En español: ${edit.location}` : ''} />
            </Field>
            <Field label="Fecha (opcional)" help="Como quieras: «Junio 2026».">
              <input autoComplete="off" data-1p-ignore value={tx('date')} onChange={(e) => setTx('date', e.target.value)} placeholder={lang === 'es' ? 'Ej.: Junio 2026' : edit.date ? `En español: ${edit.date}` : ''} />
            </Field>
          </div>
          {lang === 'es' && (
            <Field label="Categoría" help="La pestaña del portafolio donde aparece.">
              <select value={edit.category} onChange={(e) => set({ category: e.target.value as AlbumCategory })}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_ES[c]}</option>)}
              </select>
            </Field>
          )}

          <Switch
            checked={edit.published}
            onChange={(v) => set({ published: v })}
            on="Visible en la web"
            off="Oculto (borrador)"
            disabled={!canWrite}
            help={edit.published
              ? (edit.photos.length ? 'Todo el mundo lo verá en el portafolio al guardar.' : 'Saldrá en la web en cuanto tenga fotos.')
              : 'Solo lo ves tú aquí. Actívalo cuando esté listo.'}
          />

          <details className="adm-advanced">
            <summary>Opciones avanzadas</summary>
            <Field label="Dirección web" help={<>Se crea sola a partir del nombre: mariakokulina.com/es/portafolio/<b>{edit.slug || slugify(edit.title)}</b>. No la cambies si el álbum ya está publicado: los enlaces que hayas compartido dejarían de funcionar.</>}>
              <input autoComplete="off" data-1p-ignore value={edit.slug} onChange={(e) => set({ slug: slugify(e.target.value) })} placeholder={slugify(edit.title)} />
            </Field>
          </details>
        </section>

        <section className="adm-card adm-cover-card">
          <h2 className="adm-h2">Portada</h2>
          {coverPhoto
            ? <img className="adm-cover" src={coverPhoto.mid ?? coverPhoto.thumb} alt="" />
            : <div className="adm-cover adm-cover--empty">Aquí verás la portada</div>}
          <p className="adm-muted">La foto que se ve en el portafolio. Cámbiala con la <b>★</b> de cualquier foto.</p>
        </section>
      </div>

      <section className="adm-card">
        <div className="adm-card-head">
          <h2 className="adm-h2"><span className="adm-num">2</span> Fotos · {edit.photos.length}</h2>
          {edit.photos.length > 0 && (
            <label className={`btn btn-secondary adm-upload${!canWrite ? ' is-disabled' : ''}`}>
              ＋ Añadir fotos
              <input ref={fileRef} type="file" accept="image/*" multiple hidden disabled={!canWrite} onChange={(e) => upload(e.target.files)} />
            </label>
          )}
        </div>

        {edit.photos.length === 0 && pending.length === 0 ? (
          <label className={`adm-dropzone${!canWrite ? ' is-disabled' : ''}`}>
            <input ref={fileRef} type="file" accept="image/*" multiple hidden disabled={!canWrite} onChange={(e) => upload(e.target.files)} />
            <span className="adm-dropzone-icon" aria-hidden>↑</span>
            <b>Arrastra aquí las fotos desde tu carpeta</b>
            <span>o haz clic para elegirlas. Puedes elegir muchas a la vez.</span>
            <small>Da igual el tamaño: se reducen solas, sin filtros, y se guardan al terminar.</small>
          </label>
        ) : (
          <p className="adm-tip">
            <b>Para ordenar, arrastra una foto</b> a su sitio (en el móvil: mantén pulsado y arrastra).
            {' '}<b>★</b> la pone de portada · <b>⇤</b> la pone la primera · <b>×</b> la quita.
            {' '}Para añadir más, suéltalas en cualquier parte de la pantalla.
          </p>
        )}

        {pending.length > 0 && (
          <div className="adm-progress" role="progressbar" aria-valuemin={0} aria-valuemax={pending.length} aria-valuenow={pending.filter((p) => p.state === 'done' || p.state === 'error').length}>
            <div className="adm-progress-bar" style={{ width: `${(pending.filter((p) => p.state === 'done' || p.state === 'error').length / pending.length) * 100}%` }} />
            <span>Subiendo {pending.filter((p) => p.state === 'done').length} de {pending.length}… No cierres esta pestaña.</span>
          </div>
        )}

        <PhotoGrid
          photos={edit.photos}
          coverId={edit.coverId}
          pending={pending}
          disabled={!canWrite}
          onMove={(from, to) => set({ photos: move(edit.photos, from, to) })}
          onCover={(id) => set({ coverId: id })}
          onFirst={(id) => set({ photos: move(edit.photos, indexOf(id), 0) })}
          onRemove={removePhoto}
        />
      </section>

      <section className="adm-card">
        <h2 className="adm-h2"><span className="adm-num">3</span> Cómo sale en Google <small className="adm-muted">(opcional)</small></h2>
        <SnippetEditor
          value={edit.seo}
          onChange={(seo) => set({ seo })}
          url={url}
          fallback="auto"
          auto={(l) => albumAutoSnippet(edit, l)}
          focus={(l) => albumFocus(edit, l)}
          extraChecks={(l) => albumChecks(edit, l)}
          image={coverPhoto?.thumb}
          lang={lang}
          onLang={setLang}
          hint="Si lo dejas vacío se escribe solo, con el nombre, el lugar y la categoría (ya traducido). Si quieres afinarlo: qué fotografiaste, dónde y para quién."
        />
      </section>

      <div className={`adm-savebar${dirty ? ' is-on' : ''}`} aria-hidden={!dirty}>
        <span><b>Tienes cambios sin guardar.</b> <span className="adm-muted">No se ven en la web hasta que guardes.</span></span>
        <span className="adm-savebar-actions">
          <button type="button" className="adm-link" tabIndex={dirty ? 0 : -1} onClick={() => setEdit(saved)}>Descartar</button>
          <button type="button" className="btn btn-primary" tabIndex={dirty ? 0 : -1} disabled={!canWrite || saving || uploading} onClick={() => doSave()}>
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </span>
      </div>

      {dropping && (
        <div className="adm-dropoverlay" aria-hidden>
          <div><span className="adm-dropzone-icon">↑</span><b>Suelta las fotos</b><span>para añadirlas a «{edit.title}»</span></div>
        </div>
      )}
    </div>
  );
}
