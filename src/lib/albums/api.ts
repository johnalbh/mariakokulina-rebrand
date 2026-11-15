// Piezas comunes de las rutas /api/albums* y /api/admin/* del panel de álbumes.
import { DEFAULT_LANG, isLang, type Lang } from '../../i18n';
import { json } from '../http';

export const unauthorized = () => json({ error: 'No autorizado' }, 401);

/** Avisos de almacén de solo lectura (local fuera de `astro dev`): el panel los muestra tal cual. */
export const READ_ONLY = 'Almacén de solo lectura: configura Supabase.';
export const READ_ONLY_SETUP = 'El almacén es de solo lectura aquí: configura Supabase (SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY).';
export const readOnly = (message = READ_ONLY) => json({ error: message }, 503);

/** Mensaje de un error cualquiera (los de Supabase son objetos con `message`, no instancias de Error). */
export const errorMessage = (e: unknown): string => {
  if (e instanceof Error) return e.message;
  if (e && typeof e === 'object' && 'message' in e) return String(e.message);
  return String(e);
};

export const serverError = (e: unknown) => json({ error: errorMessage(e) }, 500);

/** Idioma de ?lang= (o el de reserva). */
export const requestLang = (url: URL): Lang => {
  const param = url.searchParams.get('lang');
  return isLang(param) ? param : DEFAULT_LANG;
};
