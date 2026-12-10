// BotID en el navegador: a las peticiones de BOTID_ROUTES les añade la prueba de que las hace una persona
// (un reto invisible de Vercel, sin CAPTCHA). Solo en producción: en `astro dev` y en los tests no hay Vercel
// que la compruebe, y envolver fetch ahí dejaría esas peticiones esperando un script que no existe.
import { initBotId } from 'botid/client/core';
import { BOTID_ROUTES } from './routes';

let started = false;

/** Activa BotID una vez por página. Lo llama el código que hace una petición protegida, justo antes. */
export function protectRequests() {
  if (started || !import.meta.env.PROD) return;
  started = true;
  initBotId({ protect: BOTID_ROUTES });
}
