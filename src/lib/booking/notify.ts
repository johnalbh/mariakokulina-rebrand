// Notificaciones automáticas (SPEC §7). Fase 1: solo se registran (mock). Cuando haya claves:
//   web      → Resend (email)
//   whatsapp → Twilio / WhatsApp Cloud API
//   telegram → Telegram Bot API
import type { Channel } from './types';

export type NotifyEvent = 'deposit_paid' | 'retainer_paid' | 'reminder';

export interface NotifyOptions {
  channel: Channel;
  bookingId: string;
  event: NotifyEvent;
  email?: string;
}

export async function notifyClient(options: NotifyOptions): Promise<void> {
  // TODO fases 2/5: enviar por el canal elegido con las claves del proveedor.
  console.log('[notify]', options);
}
