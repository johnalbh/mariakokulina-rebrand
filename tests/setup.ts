// Preparación común de los tests unitarios (vitest.config.ts → setupFiles).
import { afterEach } from 'vitest';

// Componentes React (Testing Library): desmontar después de cada test en los archivos con DOM.
if (typeof document !== 'undefined') {
  const { cleanup } = await import('@testing-library/react');
  afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    localStorage.clear();
    sessionStorage.clear();
  });
}
