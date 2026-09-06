# Hero del home — foto grande + tira de 6 fotogramas

**Dónde se ve:** al abrir el sitio, una foto horizontal a sangre (`hero-wide.jpg`, la del sombrero,
con la frase en serif sobre la zona clara de la izquierda; en móvil se usa `p-1-portrait.jpg` en 3:4)
y debajo la tira de 6 fotos verticales (en tablet 3 por fila, en móvil se desliza).
No hay velo ni degradado sobre las fotos: color natural.

| Archivo | Medida | Nota |
|---|---|---|
| `hero-wide.jpg` / `hero-wide-1200.jpg` | **2000 × 1125** / 1200 × 675 (16:9) | generados desde `hero-src/1-portrait.jpg`; deja la zona izquierda despejada para el texto |

## Especificaciones

| Medida | Valor |
|---|---|
| Dimensiones | **750 × 1000 px** (o mayores, misma proporción) |
| Relación | **3:4 vertical** (como la referencia) |
| Formato | JPEG progresivo, sRGB |
| Calidad | 78–82 |
| Peso máximo | **120 KB** por fotograma |
| Revelado | **Color natural.** Sin tintes, sin B&N, sin viñeteados: el sitio no aplica ningún filtro |

## Archivos (mismo nombre = reemplazo automático)

| Archivo | Qué debe mostrar |
|---|---|
| `p-1-portrait.jpg` | Retrato junto al mar (es la primera foto, también en móvil) |
| `p-2-wedding.jpg` | Boda — momento emotivo |
| `p-3-couple.jpg` | Pareja |
| `p-4-family-beach.jpg` | Familia en la playa |
| `p-5-family-walk.jpg` | Familia paseando |
| `p-6-maria.jpg` | Hoy es un recorte del retrato del About. **Sustituir por una sexta foto real** (`hero-src/6-maria.jpg`) |

## Flujo recomendado (desde originales sin recortar)

Deja los originales en `hero-src/` (ignorada por git) con los nombres
`1-portrait.jpg … 5-family-walk.jpg` (y opcionalmente `6-maria.jpg`) y ejecuta:

```bash
node scripts/gen-hero.mjs        # recorta a 750×1000 sin grading → esta carpeta
node scripts/gen-derivatives.mjs # placeholders de carga difuminados
```
