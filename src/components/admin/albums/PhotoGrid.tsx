// Rejilla de fotos del álbum: arrastrar para ordenar, ★ portada, ⇤ primera, × quitar,
// y las fotos que se están subiendo (con su miniatura) al final.
import type { AlbumPhoto } from '../../../lib/albums/types';
import Sortable, { noDrag, type DragProps } from './Sortable';
import type { UploadState } from './upload';

/** Foto en cola o subiéndose (`preview` vacío si el navegador no sabe mostrarla, p. ej. HEIC). */
export interface PendingPhoto { key: string; name: string; preview: string; state: UploadState }

interface Props {
  photos: AlbumPhoto[];
  coverId: string | null;
  pending: PendingPhoto[];
  disabled?: boolean;
  onMove(from: number, to: number): void;
  onCover(id: string): void;
  onFirst(id: string): void;
  onRemove(id: string): void;
}

const PENDING_LABEL: Record<UploadState, string> = { waiting: 'En cola', uploading: 'Subiendo…', done: 'Lista', error: 'Error' };

export default function PhotoGrid({ photos, coverId, pending, disabled, onMove, onCover, onFirst, onRemove }: Props) {
  // Sin portada elegida, la web usa la primera foto.
  const coverOf = coverId ?? photos[0]?.id;

  const tile = (p: AlbumPhoto, i: number, drag?: DragProps) => {
    const isCover = p.id === coverOf;
    const cls = `adm-photo${isCover ? ' is-cover' : ''}${drag?.isDragging ? ' is-ghost' : ''}${drag ? '' : ' is-overlay'}`;
    const body = (
      <>
        <img src={p.thumb} alt="" loading="lazy" draggable={false} />
        <span className="adm-photo-pos">{i + 1}</span>
        {isCover && <span className="adm-photo-tag">★ Portada</span>}
        {drag && (
          <div className="adm-photo-actions" {...noDrag}>
            <button type="button" className={isCover ? 'is-on' : ''} onClick={() => onCover(p.id)} title="Usar como portada" aria-label={`Usar la foto ${i + 1} como portada`}>★</button>
            <button type="button" onClick={() => onFirst(p.id)} disabled={i === 0} title="Ponerla la primera" aria-label={`Poner la foto ${i + 1} la primera`}>⇤</button>
            <button type="button" className="is-danger" onClick={() => onRemove(p.id)} title="Quitar del álbum" aria-label={`Quitar la foto ${i + 1}`}>×</button>
          </div>
        )}
      </>
    );
    if (!drag) return <div className={cls}>{body}</div>;
    return (
      <li ref={drag.ref} style={drag.style} className={cls} {...drag.attributes} {...drag.listeners} aria-label={`Foto ${i + 1}${isCover ? ', portada' : ''}. Arrastra para moverla.`}>
        {body}
      </li>
    );
  };

  return (
    <Sortable
      items={photos}
      getId={(p) => p.id}
      onMove={onMove}
      layout="grid"
      className="adm-photos"
      disabled={disabled}
      describe={(_, i) => `la foto ${i + 1}`}
      renderItem={(p, i, drag) => tile(p, i, drag)}
      renderOverlay={(p, i) => tile(p, i)}
      after={pending.map((p) => (
        <li key={p.key} className={`adm-photo adm-photo--pending is-${p.state}`} aria-label={`${p.name}: ${PENDING_LABEL[p.state]}`}>
          {p.preview ? <img src={p.preview} alt="" /> : <span className="adm-photo-name">{p.name}</span>}
          <span className="adm-photo-state">{p.state === 'uploading' && <i className="adm-spinner" aria-hidden />}{PENDING_LABEL[p.state]}</span>
        </li>
      ))}
    />
  );
}
