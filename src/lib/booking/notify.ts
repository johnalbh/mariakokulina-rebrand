// Automatic notifications (SPEC §7). Phase 1: logs (mock). Wire real senders when keys exist:
//   web      → Resend (email)
//   whatsapp → Twilio / WhatsApp Cloud API
//   telegram → Telegram Bot API
import type { Channel } from './types';

export async function notifyClient(opts: {
  channel: Channel;
  bookingId: string;
  event: 'deposit_paid' | 'retainer_paid' | 'reminder';
  email?: string;
}): Promise<void> {
  // TODO Phase 2/5: dispatch through the chosen channel using the provider keys.
  console.log('[notify]', opts);
}
