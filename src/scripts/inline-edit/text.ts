// Leer lo que Maria escribe en la página y adaptarlo al tipo de texto.

/** Texto del elemento en edición (los <br>/<div>/<p> que cuele el navegador cuentan como saltos de línea). */
export function readText(el: Node): string {
  let out = '';
  el.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) out += n.textContent;
    else if (n.nodeName === 'BR') out += '\n';
    else if (n.nodeType === Node.ELEMENT_NODE) {
      const breaks = out && !out.endsWith('\n') && /^(DIV|P)$/.test(n.nodeName);
      out += (breaks ? '\n' : '') + readText(n);
    }
  });
  return out;
}

/** Texto de una línea (tipo «plain»): los saltos de línea, con sus espacios alrededor, pasan a un espacio. */
export const oneLine = (s: string) => s.replace(/\s*\n\s*/g, ' ');
