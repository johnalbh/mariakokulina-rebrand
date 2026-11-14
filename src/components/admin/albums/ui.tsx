// Piezas pequeñas del panel de álbumes: campo con ayuda, interruptor, aviso flotante y lista de pasos.
import type { ReactNode } from 'react';
import type { Flash } from '../useAdminSession';

/** Campo con su etiqueta y una frase de ayuda debajo (en lenguaje normal, con ejemplo). */
export function Field({ label, help, children, wide = false }: { label: string; help?: ReactNode; children: ReactNode; wide?: boolean }) {
  return (
    <label className={`adm-field${wide ? ' adm-field--wide' : ''}`}>
      <span>{label}</span>
      {children}
      {help && <small className="adm-help">{help}</small>}
    </label>
  );
}

/** Interruptor sí/no grande y claro. */
export function Switch({ checked, onChange, on, off, help, disabled }: {
  checked: boolean; onChange(v: boolean): void; on: string; off: string; help?: ReactNode; disabled?: boolean;
}) {
  return (
    <label className={`adm-switch${checked ? ' is-on' : ''}${disabled ? ' is-disabled' : ''}`}>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="adm-switch-track" aria-hidden><span className="adm-switch-thumb" /></span>
      <span className="adm-switch-text">
        <b>{checked ? on : off}</b>
        {help && <small>{help}</small>}
      </span>
    </label>
  );
}

/** Aviso flotante abajo (con «Deshacer» cuando se puede). */
export function Toast({ msg, onClose }: { msg: Flash; onClose(): void }) {
  if (!msg) return null;
  return (
    <div className={`adm-toast adm-toast--${msg.kind}`} role="status" aria-live="polite">
      <span className="adm-toast-icon" aria-hidden>{msg.kind === 'ok' ? '✓' : '!'}</span>
      <span>{msg.text}</span>
      {msg.action && <button type="button" className="adm-toast-action" onClick={() => { msg.action!.run(); onClose(); }}>{msg.action.label}</button>}
      <button type="button" className="adm-toast-close" aria-label="Cerrar aviso" onClick={onClose}>×</button>
    </div>
  );
}

/** Pasos que se marcan solos («Para publicar este álbum»). */
export function Steps({ steps, title }: { steps: { done: boolean; text: ReactNode }[]; title: string }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <div className="adm-steps">
      <div className="adm-steps-head">
        <b>{title}</b>
        <span className="adm-muted">{done} de {steps.length}</span>
      </div>
      <div className="adm-steps-bar" aria-hidden><span style={{ width: `${(done / steps.length) * 100}%` }} /></div>
      <ol>
        {steps.map((s, i) => (
          <li key={i} className={s.done ? 'is-done' : ''}><span aria-hidden>{s.done ? '✓' : i + 1}</span><span>{s.text}</span></li>
        ))}
      </ol>
    </div>
  );
}
