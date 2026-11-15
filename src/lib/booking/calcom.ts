// Cal.com — videollamada de conexión (SPEC §4.2 / §6). Es el único contacto humano que NO se automatiza;
// todo lo de alrededor (agenda, enlace de vídeo, recordatorios) sí. PUBLIC_CALCOM_EMBED_LINK = tipo de evento.
export const CONNECTION_CALL_LINK: string =
  import.meta.env.PUBLIC_CALCOM_EMBED_LINK || 'https://cal.com/mariakokulina/llamada-conexion';

/** Notas para la cita, una línea «etiqueta: valor» por respuesta rellenada. */
export function callNotes(entries: [label: string, value: string | undefined][]): string {
  return entries.flatMap(([label, value]) => (value?.trim() ? [`${label}: ${value.trim()}`] : [])).join('\n');
}

/**
 * Enlace de Cal.com con las «notas adicionales» del formulario de reserva ya rellenas (parámetro `notes`),
 * para que lo que el cliente contó antes de la llamada le llegue a Maria con la cita.
 */
export function prefillCallNotes(link: string, notes: string): string {
  if (!notes.trim()) return link;
  try {
    const url = new URL(link);
    url.searchParams.set('notes', notes);
    return url.toString();
  } catch {
    return link; // enlace relativo o mal escrito: mejor sin notas que sin enlace
  }
}
