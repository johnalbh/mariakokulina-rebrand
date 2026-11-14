// Lista de álbumes = orden del portafolio en la web. Arrastrar para ordenar (se guarda solo),
// crear un álbum nuevo con su nombre y categoría, abrir o eliminar.
import { useState } from 'react';
import { CATEGORIES, cover, type Album, type AlbumCategory } from '../../../lib/albums/types';
import Sortable, { noDrag, type DragProps } from './Sortable';
import { Field } from './ui';

export const CAT_ES: Record<AlbumCategory, string> = { wedding: 'Bodas', couple: 'Parejas', family: 'Familia', portrait: 'Retratos', commercial: 'Comercial' };

interface Props {
  loaded: boolean;
  albums: Album[];
  canWrite: boolean;
  busy: boolean;
  onOpen(a: Album): void;
  onMove(from: number, to: number): void;
  onCreate(title: string, category: AlbumCategory): Promise<void>;
  onDelete(id: string): Promise<void>;
}

export default function AlbumList({ loaded, albums, canWrite, busy, onOpen, onMove, onCreate, onDelete }: Props) {
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AlbumCategory>('wedding');
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const published = albums.filter((a) => a.published && a.photos.length).length;

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreate(title.trim(), category);
    setTitle(''); setCreating(false);
  };

  const row = (a: Album, i: number, drag?: DragProps) => {
    const c = cover(a);
    const live = a.published && a.photos.length > 0;
    const cls = `adm-item${drag?.isDragging ? ' is-ghost' : ''}${drag ? '' : ' is-overlay'}`;
    const body = (
      <>
        <span className="adm-grip" aria-hidden title="Arrastra para mover">⠿</span>
        <span className="adm-item-pos">{i + 1}</span>
        <button type="button" className="adm-item-cover" onClick={() => onOpen(a)} {...noDrag} tabIndex={-1} aria-hidden>
          {c ? <img src={c.thumb} alt="" loading="lazy" draggable={false} /> : <span className="adm-muted">Sin fotos</span>}
        </button>
        <div className="adm-item-body">
          <button type="button" className="adm-item-title" onClick={() => onOpen(a)} {...noDrag}>{a.title}</button>
          <span className="adm-muted">{CAT_ES[a.category]} · {a.location || 'sin lugar'} · {a.photos.length} foto{a.photos.length === 1 ? '' : 's'}</span>
          <span className={`adm-pill${live ? ' is-live' : ''}`}>{live ? '● En la web' : a.published ? '○ Sin fotos todavía' : '○ Borrador (oculto)'}</span>
        </div>
        {drag && (
          <div className="adm-item-actions" {...noDrag}>
            <button type="button" className="btn btn-primary adm-small" onClick={() => onOpen(a)}>Editar</button>
            {live && <a className="adm-link" href={`/es/portafolio/${a.slug}`} target="_blank" rel="noopener">Ver en la web</a>}
            {confirmDel === a.id ? (
              <span className="adm-confirm" role="alert">
                ¿Borrar «{a.title}» y sus {a.photos.length} fotos? No se puede deshacer.
                <button type="button" className="adm-link is-danger" onClick={async () => { await onDelete(a.id); setConfirmDel(null); }}>Sí, borrar</button>
                <button type="button" className="adm-link" onClick={() => setConfirmDel(null)}>Cancelar</button>
              </span>
            ) : (
              <button type="button" className="adm-link is-danger" disabled={!canWrite} onClick={() => setConfirmDel(a.id)}>Eliminar</button>
            )}
          </div>
        )}
      </>
    );
    if (!drag) return <div className={cls}>{body}</div>;
    return (
      <li ref={drag.ref} style={drag.style} className={cls} {...drag.attributes} {...drag.listeners} aria-label={`Álbum ${i + 1}: ${a.title}. Arrastra para moverlo.`}>
        {body}
      </li>
    );
  };

  return (
    <>
      <div className="adm-head">
        <div>
          <h1 className="adm-title">Tus álbumes</h1>
          <p className="adm-muted">{albums.length} álbumes · {published} en la web</p>
        </div>
        {!creating && <button className="btn btn-primary" disabled={!canWrite || busy} onClick={() => setCreating(true)}>＋ Nuevo álbum</button>}
      </div>

      {loaded && albums.length === 0 && !creating && (
        <div className="adm-empty">
          <b>Todavía no hay álbumes.</b>
          <span>Crea el primero: le pones un nombre, subes las fotos y lo publicas.</span>
          <button className="btn btn-primary" disabled={!canWrite} onClick={() => setCreating(true)}>＋ Crear mi primer álbum</button>
        </div>
      )}

      {creating && (
        <form className="adm-card adm-create" onSubmit={create}>
          <h2 className="adm-h2">Nuevo álbum</h2>
          <div className="adm-row">
            <Field label="Nombre del álbum" help="Así se verá en la web. Ej.: «Boda de Ana y Luis» o «Familia en Marbella».">
              <input autoComplete="off" data-1p-ignore value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej.: Boda de Ana y Luis" autoFocus required />
            </Field>
            <Field label="Categoría" help="La pestaña del portafolio donde aparecerá.">
              <select value={category} onChange={(e) => setCategory(e.target.value as AlbumCategory)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{CAT_ES[c]}</option>)}
              </select>
            </Field>
          </div>
          <p className="adm-muted">Después podrás subir las fotos, elegir la portada y publicarlo. Se crea oculto: nadie lo ve hasta que tú lo actives.</p>
          <div className="adm-create-actions">
            <button className="btn btn-primary" type="submit" disabled={!title.trim() || busy}>Crear y añadir fotos →</button>
            <button type="button" className="adm-link" onClick={() => setCreating(false)}>Cancelar</button>
          </div>
        </form>
      )}

      {albums.length > 0 && (
        <p className="adm-tip">
          <b>Este es el orden del portafolio en la web.</b> Para cambiarlo, <b>arrastra un álbum</b> arriba o abajo
          (en el móvil: mantén pulsado y arrastra). Se guarda solo.
        </p>
      )}
      <Sortable
        items={albums}
        getId={(a) => a.id}
        onMove={onMove}
        layout="list"
        className="adm-list"
        disabled={!canWrite || busy}
        describe={(a) => `el álbum ${a.title}`}
        renderItem={(a, i, drag) => row(a, i, drag)}
        renderOverlay={(a, i) => row(a, i)}
      />
    </>
  );
}
