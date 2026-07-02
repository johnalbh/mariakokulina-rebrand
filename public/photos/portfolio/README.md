# Portfolio — galería principal

**Dónde se ven:** pestañas del portfolio del home, tarjetas de servicios,
avatares de testimonios, strip de Instagram, y en /bodas (hero, antes/después).
⚠️ Hoy son **ejemplos de Unsplash con marca de agua** — reemplazar por fotos reales.

## Especificaciones

| Medida | Valor |
|---|---|
| Dimensiones | **1600 × 2000 px** |
| Relación | **4:5 vertical** (como Instagram) |
| Formato | JPEG progresivo, sRGB |
| Calidad | 75–82 |
| Peso máximo | **500 KB** por imagen |

## Archivos y dónde aparece cada uno

| Archivo | Contenido ideal | Usos extra además de la galería |
|---|---|---|
| `w1.jpg` | Boda — ceremonia (Ronda) | — |
| `w2.jpg` | Boda — pareja (Málaga) | **og:image** (la miniatura al compartir el sitio) + Instagram |
| `w3.jpg` | Boda — detalle/momento | — |
| `w4.jpg` | Boda — fiesta/baile (Puerto Banús) | avatar testimonio 3 |
| `w5.jpg` | Boda — LA MEJOR (Marbella) | **hero de /bodas** + tarjeta "Bodas" + antes/después |
| `w6.jpg` | Boda — familia en boda (Mijas) | Instagram |
| `w7.jpg` | Boda — golden hour (Costa del Sol) | Instagram |
| `couple1.jpg` | Pareja — abrazo/risa (Marbella) | tarjeta "Parejas" + avatar testimonio 2 + antes/después + Instagram |
| `family1.jpg` | Familia — juego (Málaga) | Instagram |
| `family2.jpg` | Familia — conexión (Marbella) | tarjeta "Familia" + avatar testimonio 1 + antes/después |
| `portrait1.jpg` | Retrato editorial (Málaga) | tarjeta "Retrato y marca" |
| `portrait2.jpg` | Retrato/marca personal (Marbella) | Instagram |

**La primera foto de cada categoría** (w5, couple1, family2, portrait1) se muestra
en grande (2×2) — que sean las más fuertes.

Reemplaza con el mismo nombre y ejecuta `node scripts/gen-derivatives.mjs`.
