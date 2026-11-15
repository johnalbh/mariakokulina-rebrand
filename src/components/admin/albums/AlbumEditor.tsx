// Editor de un álbum, pensado para usarlo sin experiencia:
//   · pasos «Para publicar este álbum» que se marcan solos
//   · cada campo con una frase de ayuda y un ejemplo
//   · fotos: soltar en cualquier parte de la pantalla, miniaturas mientras suben, arrastrar para ordenar
//   · quitar una foto se puede deshacer; barra fija «Cambios sin guardar» abajo
// Las piezas que solo pintan están en EditorParts.tsx; la subida, en upload.ts.
import { useRef, useState } from 'react';
import type { Lang } from '../../../i18n';
import { cover, isLive, slugify, type Album, type AlbumPhoto } from '../../../lib/albums/types';
import { albumAutoSnippet, albumChecks, albumFocus, albumPath } from '../../../lib/seo/album';
import { pageUrl } from '../../../lib/seo/urls';
import SnippetEditor from '../../seo/SnippetEditor';
import type { AdminApi, FlashFn } from '../useAdminSession';
import {
  AddPhotosButton, AlbumDetails, CoverCard, DropOverlay, Dropzone, PhotosTip, SaveBar, UploadProgress, publishSteps, stepsTitle,
} from './EditorParts';
import { moveItem, uploadSummary } from './helpers';
import { useFileDrop, useLeaveWarning } from './hooks';
import PhotoGrid, { type PendingPhoto } from './PhotoGrid';
import { Steps } from './ui';
import { byName, hasPreview, isImage, sendPhoto, uploadAll } from './upload';

interface Props {
  album: Album;
  canWrite: boolean;
  api: AdminApi;
  flash: FlashFn;
  /** Guarda en el servidor y actualiza la lista; devuelve el álbum guardado (o null si falló, ya avisado). */
  save(album: Album): Promise<Album | null>;
  onBack(): void;
}

/** Clave única de cada foto en cola (dos subidas seguidas no pueden repetirla). */
let pendingSeq = 0;

export default function AlbumEditor({ album, canWrite, api, flash, save, onBack }: Props) {
  const [edit, setEdit] = useState<Album>(album);
  const [saved, setSaved] = useState<Album>(album);
  const [lang, setLang] = useState<Lang>('es');
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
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
  useLeaveWarning(dirty || uploading);

  const doSave = async (next = editRef.current, quiet = false) => {
    setSaving(true);
    const result = await save(next);
    setSaving(false);
    if (!result) return null;
    setSaved(result);
    setEdit(result);
    if (!quiet) flash('ok', isLive(result) ? 'Guardado. Ya está en la web.' : 'Guardado.');
    return result;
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

  /** Añade las fotos subidas y guarda. Si el guardado falla, se quedan en el editor como cambio sin
   *  guardar (los archivos ya están en el servidor) para reintentarlo con «Guardar cambios». */
  const addUploaded = async (added: AlbumPhoto[]) => {
    const withPhotos = (a: Album): Album => ({ ...a, photos: [...a.photos, ...added], coverId: a.coverId ?? added[0].id });
    if (await doSave(withPhotos(editRef.current), true)) return true;
    setEdit(withPhotos);
    return false;
  };

  const upload = async (list: FileList | File[] | null) => {
    if (!list || !canWrite) return;
    const files = Array.from(list).filter(isImage).sort(byName);
    if (!files.length) return flash('err', 'Eso no parecen fotos. Elige archivos JPG o PNG.');
    const current = editRef.current;
    const slug = slugify(current.slug || current.title);
    const items: PendingPhoto[] = files.map((f) => ({
      key: `up-${++pendingSeq}`,
      name: f.name,
      preview: hasPreview(f) ? URL.createObjectURL(f) : '',
      state: 'waiting',
    }));
    setPending((p) => [...p, ...items]);

    const results = await uploadAll(
      files,
      (file) => sendPhoto(api, slug, file),
      (k, state) => setPending((p) => p.map((x) => (x.key === items[k].key ? { ...x, state } : x))),
    );
    const added = results.filter((p): p is AlbumPhoto => p !== null);
    const failed = files.length - added.length;
    const stored = added.length ? await addUploaded(added) : true;

    const keys = new Set(items.map((x) => x.key));
    setPending((p) => p.filter((x) => !keys.has(x.key)));
    items.forEach((x) => x.preview && URL.revokeObjectURL(x.preview));
    if (fileRef.current) fileRef.current.value = '';
    // Si no se guardó, save() ya mostró el error: no taparlo con «añadidas y guardadas».
    if (!stored) return;
    flash(failed ? 'err' : 'ok', uploadSummary(added.length, failed));
  };

  // Soltar fotos en cualquier parte de la pantalla.
  const dropping = useFileDrop(canWrite, upload);

  const back = () => {
    if (uploading) return flash('err', 'Espera a que terminen de subirse las fotos.');
    if (dirty && !window.confirm('Tienes cambios sin guardar. ¿Salir sin guardarlos?')) return;
    onBack();
  };

  const live = isLive(saved);
  const steps = publishSteps(edit, live, dirty);
  const coverPhoto = cover(edit);
  const url = (l: Lang) => pageUrl(l, albumPath({ slug: slugify(edit.slug || edit.title) }));
  const fileInput = { inputRef: fileRef, canWrite, onFiles: upload };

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

      <Steps steps={steps} title={stepsTitle(live, steps.every((s) => s.done))} />

      <div className="adm-grid">
        <AlbumDetails album={edit} lang={lang} onLang={setLang} onChange={set} canWrite={canWrite} />
        <CoverCard photo={coverPhoto} />
      </div>

      <section className="adm-card">
        <div className="adm-card-head">
          <h2 className="adm-h2"><span className="adm-num">2</span> Fotos · {edit.photos.length}</h2>
          {edit.photos.length > 0 && <AddPhotosButton {...fileInput} />}
        </div>

        {edit.photos.length === 0 && pending.length === 0 ? <Dropzone {...fileInput} /> : <PhotosTip />}

        {pending.length > 0 && <UploadProgress pending={pending} />}

        <PhotoGrid
          photos={edit.photos}
          coverId={edit.coverId}
          pending={pending}
          disabled={!canWrite}
          onMove={(from, to) => set({ photos: moveItem(edit.photos, from, to) })}
          onCover={(id) => set({ coverId: id })}
          onFirst={(id) => set({ photos: moveItem(edit.photos, indexOf(id), 0) })}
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

      <SaveBar dirty={dirty} saving={saving} disabled={!canWrite || saving || uploading} onDiscard={() => setEdit(saved)} onSave={() => doSave()} />

      {dropping && <DropOverlay title={edit.title} />}
    </div>
  );
}
