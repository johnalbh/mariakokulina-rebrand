// Álbumes que este navegador ya conoce (localStorage), para que la home marque «Nuevo» en los que Maria ha
// publicado desde la primera visita y el visitante aún no ha abierto: una razón para volver a mirar.
// En la primera visita no hay nada nuevo: todos los publicados se apuntan como conocidos. Abrir un álbum (o
// llegar a él bajando desde otro, ver album.ts) lo apunta también. Sin localStorage no se marca nada.

const KEY = 'mk-albums-seen';
/** Tope de la lista guardada (se quedan los últimos apuntados). */
const MAX_SLUGS = 500;

/** Los conocidos, o null si no hay nada guardado (primera visita, o storage no disponible). */
function read(): Set<string> | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return null;
    const list: unknown = JSON.parse(raw);
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return null;
  }
}

function write(seen: Set<string>) {
  try {
    localStorage.setItem(KEY, JSON.stringify([...seen].slice(-MAX_SLUGS)));
  } catch {
    // sin storage (navegación privada estricta) o cuota llena: no se recuerda nada
  }
}

/**
 * De los álbumes publicados (`slugs`), los que son nuevos para este visitante. La primera vez no hay ninguno:
 * se apuntan todos como conocidos, y a partir de ahí solo cuentan los que se publiquen después.
 */
export function newAlbums(slugs: string[]): Set<string> {
  const seen = read();
  if (!seen) {
    write(new Set(slugs));
    return new Set();
  }
  return new Set(slugs.filter((slug) => !seen.has(slug)));
}

/**
 * El visitante ha visto este álbum: deja de ser nuevo. `published` (todos los publicados) es para la primera
 * visita que empieza en un álbum: si aún no hay nada guardado, se apuntan todos como conocidos.
 */
export function markSeen(slug: string, published: string[] = []) {
  const stored = read();
  if (stored?.has(slug)) return;
  const seen = stored ?? new Set(published);
  seen.add(slug);
  write(seen);
}
