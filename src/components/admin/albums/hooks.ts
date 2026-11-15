// Hooks del editor de álbumes que tocan la ventana entera.
import { useEffect, useRef, useState } from 'react';

/** Mientras `active`, el navegador pregunta antes de cerrar o recargar la pestaña. */
export function useLeaveWarning(active: boolean) {
  useEffect(() => {
    if (!active) return;
    // returnValue está obsoleto, pero algunos navegadores (Chrome < 119) solo avisan si se asigna.
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [active]);
}

/**
 * Soltar archivos en cualquier parte de la pantalla. Devuelve si hay archivos encima de la ventana
 * (para mostrar el aviso «Suelta las fotos»). Arrastrar texto o elementos de la página no cuenta.
 */
export function useFileDrop(enabled: boolean, onFiles: (files: FileList) => void): boolean {
  const [over, setOver] = useState(false);
  const callback = useRef(onFiles);
  callback.current = onFiles;

  useEffect(() => {
    if (!enabled) return;
    // dragenter/dragleave saltan en cada elemento hijo: se cuenta la profundidad para saber cuándo sale de verdad.
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => { if (!hasFiles(e)) return; e.preventDefault(); depth++; setOver(true); };
    const dragOver = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const leave = (e: DragEvent) => { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) setOver(false); };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setOver(false);
      if (e.dataTransfer) callback.current(e.dataTransfer.files);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', dragOver);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', dragOver);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, [enabled]);

  return over;
}
