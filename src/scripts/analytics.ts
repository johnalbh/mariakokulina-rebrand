// Eventos propios en Vercel Web Analytics (`window.va` lo crea <Analytics /> de Layout.astro; en local
// y en los tests no existe y track() no hace nada).
type VercelAnalytics = (type: 'event', payload: { name: string; data?: Record<string, string | number> }) => void;

export function track(name: string, data?: Record<string, string | number>) {
  const va = (window as unknown as { va?: VercelAnalytics }).va;
  if (typeof va === 'function') va('event', { name, data });
}
