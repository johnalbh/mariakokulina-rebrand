// Descarga las fuentes de Google Fonts una sola vez y las deja self-hosted:
//   public/fonts/*.woff2  +  src/styles/fonts.css (@font-face con unicode-range)
// Elimina la dependencia de fonts.googleapis.com (≈100-300 ms menos en el primer render).
// Re-ejecutar solo si cambian familias/pesos:  node scripts/gen-fonts.mjs
import { writeFileSync, mkdirSync } from 'node:fs';

// Cormorant Garamond = display serif (se queda: itálicas emocionales + cirílico OK)
// Manrope = sans de cuerpo/UI (sustituyó a Inter: misma legibilidad, tono más cálido)
// Tenor Sans = acento de rótulos en mayúsculas (Cyreal, cirílico nativo, 1 peso)
const CSS_URL =
  'https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,500;0,600;1,300;1,400&family=Manrope:wght@400;500;600;700&family=Tenor+Sans&display=swap';
const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36';
// El sitio es EN/ES/RU/UK → latinos + cirílicos; el resto de subsets no se usa.
const SUBSETS = new Set(['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext']);

/** Descarga que falla en voz alta (un 404 no debe acabar guardado como .woff2). */
async function download(url, init) {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(`${res.status} al descargar ${url}`);
  return res;
}

const css = await (await download(CSS_URL, { headers: { 'User-Agent': UA } })).text();
const blocks = [...css.matchAll(/\/\* ([\w-]+) \*\/\s*@font-face\s*\{([^}]+)\}/g)];
if (!blocks.length) throw new Error('No se pudo parsear el CSS de Google Fonts');

mkdirSync('public/fonts', { recursive: true });
let out = `/* Generado por scripts/gen-fonts.mjs — no editar a mano */\n`;
let count = 0;

for (const [, subset, body] of blocks) {
  if (!SUBSETS.has(subset)) continue;
  const family = body.match(/font-family:\s*'([^']+)'/)[1];
  const style = body.match(/font-style:\s*(\w+)/)[1];
  const weight = body.match(/font-weight:\s*(\d+)/)[1];
  const url = body.match(/url\((https:[^)]+\.woff2)\)/)[1];
  const range = body.match(/unicode-range:\s*([^;]+);?/)[1].trim();
  const slug = family.toLowerCase().replace(/ /g, '-');
  // Formato <familia>-<i?><peso>-<subset>.woff2: Layout.astro precarga dos por nombre (CRITICAL_FONTS).
  const file = `${slug}-${style === 'italic' ? 'i' : ''}${weight}-${subset}.woff2`;

  const buf = Buffer.from(await (await download(url)).arrayBuffer());
  writeFileSync(`public/fonts/${file}`, buf);
  out += `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:swap;src:url(/fonts/${file}) format('woff2');unicode-range:${range};}\n`;
  count++;
}

writeFileSync('src/styles/fonts.css', out);
console.log(`✓ ${count} archivos → public/fonts/ + src/styles/fonts.css`);
