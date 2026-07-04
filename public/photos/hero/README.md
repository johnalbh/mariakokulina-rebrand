# Hero del home — filmstrip de 5 fotogramas

**Dónde se ve:** la tira de 5 fotos verticales a pantalla completa al abrir el sitio
(en tablet se ven 3, en móvil 1 — la primera es LA portada móvil).

## Especificaciones

| Medida | Valor |
|---|---|
| Dimensiones | **800 × 1200 px** (o mayores, misma proporción) |
| Relación | **2:3 vertical** |
| Formato | JPEG progresivo, sRGB |
| Calidad | 76–80 |
| Peso máximo | **150 KB** por fotograma |

## Archivos (mismo nombre = reemplazo automático)

| Archivo | Qué debe mostrar | Nota |
|---|---|---|
| `p-1-portrait.jpg` | Retrato cálido — ES LA PORTADA EN MÓVIL y el panel bajo el texto | sujeto legible con texto blanco encima |
| `p-2-wedding.jpg` | Boda — momento emotivo | |
| `p-3-couple.jpg` | Pareja — idealmente B&N o tono film | el contraste B&N/color da el aire editorial |
| `p-4-family-beach.jpg` | Familia — primer plano de conexión | |
| `p-5-family-walk.jpg` | Familia/escena amplia — respiro visual | cierra la tira con aire |

**La gracia del filmstrip es el RANGO**: mezclar plano cerrado y abierto, color y B&N,
boda y familia. Cinco fotos parecidas matan el efecto.

## Flujo recomendado (desde originales sin recortar)

Deja los originales en `hero-src/` (ignorada por git) con los nombres
`1-portrait.jpg … 5-family-walk.jpg` y ejecuta:

```bash
node scripts/gen-hero.mjs        # recorta a 800×1200 con grading → esta carpeta
node scripts/gen-derivatives.mjs # placeholders de carga difuminados
```
