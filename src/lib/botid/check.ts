// BotID en el servidor, para las rutas de BOTID_ROUTES. En Vercel, checkBotId() lee la petición del contexto de
// la función (sirve con Astro tal cual); en local y en los tests responde siempre «persona».
import { checkBotId } from 'botid/server';

/** ¿La petición la hizo un bot? Si BotID falla (p. ej. el proyecto sin OIDC) deja pasar y lo anota: la
 *  contraseña y la validación siguen protegiendo la ruta, y Maria nunca se queda sin poder entrar. */
export async function isBot(): Promise<boolean> {
  try {
    return (await checkBotId()).isBot;
  } catch (e) {
    console.error('[botid] sin veredicto, se deja pasar:', e);
    return false;
  }
}
