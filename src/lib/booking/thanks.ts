// Confirmación (/reservar/gracias, página estática): muestra los siguientes pasos según la URL de vuelta del pago.
//   ?ch=whatsapp|telegram|web → por dónde confirmo · ?call=1 (bodas) → la videollamada de conexión
import { isChannel } from './contact';

export function revealNextSteps(root: ParentNode, search: string): void {
  const query = new URLSearchParams(search);
  const channel = query.get('ch');
  if (isChannel(channel)) root.querySelector(`[data-channel="${channel}"]`)?.removeAttribute('hidden');
  if (query.get('call') === '1') root.querySelector('#connectionCall')?.removeAttribute('hidden');
}
