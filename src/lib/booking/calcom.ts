// Cal.com — connection call (SPEC §4.2 / §6). The "llamada de conexión" is the one
// human touchpoint that is NOT automated; everything around it (scheduling, video
// link, reminders) is. Configure PUBLIC_CALCOM_EMBED_LINK to your Cal.com event type.
export const CONNECTION_CALL_LINK =
  import.meta.env.PUBLIC_CALCOM_EMBED_LINK || 'https://cal.com/mariakokulina/llamada-conexion';
