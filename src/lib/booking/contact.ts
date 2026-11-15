// Reglas de los datos de contacto, compartidas por los formularios (navegador) y POST /api/checkout:
// así el cliente ve el error en su idioma antes de enviar y el servidor nunca acepta menos.
import { CHANNELS, type Channel, type ClientInput } from './types';

/** Canal si el cliente no elige ninguno (el mismo que viene marcado en el formulario). */
export const DEFAULT_CHANNEL: Channel = 'whatsapp';

export const isChannel = (value: unknown): value is Channel => CHANNELS.includes(value as Channel);

/** algo@dominio.tld sin espacios: lo mínimo para que Stripe acepte el email y la confirmación llegue. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const isValidEmail = (email: string): boolean => EMAIL_PATTERN.test(email.trim());

export type ContactProblem = 'required' | 'invalidEmail';

type Contact = Pick<ClientInput, 'name' | 'email' | 'phone_whatsapp'>;

/** Qué impide enviar estos datos de contacto (null si nada). */
export function contactProblem({ name, email, phone_whatsapp }: Contact): ContactProblem | null {
  if (!name.trim() || !email.trim() || !phone_whatsapp.trim()) return 'required';
  if (!isValidEmail(email)) return 'invalidEmail';
  return null;
}
