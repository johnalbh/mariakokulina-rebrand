// Enlaces directos al panel de Keystatic (/admin/seo, modo edición de la web).
// Con almacenamiento en GitHub o Keystatic Cloud las rutas van bajo /keystatic/branch/<rama>/…
const remote = import.meta.env.PUBLIC_KEYSTATIC_CLOUD_PROJECT || import.meta.env.PUBLIC_KEYSTATIC_GITHUB_REPO;

export const KEYSTATIC_BASE = remote
  ? `/keystatic/branch/${encodeURIComponent(import.meta.env.PUBLIC_KEYSTATIC_BRANCH || 'master')}`
  : '/keystatic';

/** Pantalla de Keystatic de un archivo de content/: 'home' → singleton · 'cities/malaga' → entrada de la colección. */
export function keystaticUrl(file: string): string {
  const [collection, item] = file.split('/');
  return item
    ? `${KEYSTATIC_BASE}/collection/${collection}/item/${encodeURIComponent(item)}`
    : `${KEYSTATIC_BASE}/singleton/${collection}`;
}
