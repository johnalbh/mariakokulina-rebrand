// Preparación común de los tests unitarios (vitest.config.ts → setupFiles).
import { afterEach, vi } from 'vitest';

// BotID (src/lib/botid/check.ts): los tests nunca llaman a Vercel. Por defecto la petición es de una persona;
// un test puede decir que es de un bot con vi.mocked(checkBotId).mockResolvedValueOnce(…).
vi.mock('botid/server', () => ({
  checkBotId: vi.fn(async () => ({ isBot: false, isHuman: true, isVerifiedBot: false, bypassed: true })),
}));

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
