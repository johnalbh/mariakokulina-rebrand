// Rutas protegidas con BotID (Vercel): el navegador firma sus peticiones (client.ts) y el servidor las
// comprueba (check.ts). Si las dos listas no coincidieran, todas las peticiones parecerían de un bot: por eso
// hay una sola, aquí.

/** Peticiones del navegador a rutas sensibles: la entrada al panel (frena a quien intenta adivinar la
 *  contraseña) y la reserva con pago (guarda la reserva y crea el pago en Stripe). */
export const BOTID_ROUTES = [
  { path: '/api/admin/login', method: 'POST' },
  { path: '/api/checkout', method: 'POST' },
];
