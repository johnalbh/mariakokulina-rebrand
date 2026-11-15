// sessionStorage / localStorage sin romper el editor: en modo privado o con el almacenamiento bloqueado el
// navegador lanza errores; entonces se sigue sin guardar (lo escrito dura lo que dure la página).
export interface SafeStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
}

export function safeStorage(area: () => Storage): SafeStorage {
  return {
    get(key) {
      try { return area().getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { area().setItem(key, value); } catch { /* sin almacenamiento */ }
    },
    remove(key) {
      try { area().removeItem(key); } catch { /* sin almacenamiento */ }
    },
  };
}

/** Lo de esta pestaña: sesión del panel, modo edición activo, aviso tras recargar. */
export const session = safeStorage(() => sessionStorage);
/** Lo que sobrevive a cerrar la pestaña: los cambios sin guardar. */
export const local = safeStorage(() => localStorage);
