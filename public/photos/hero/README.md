# Hero del home — 5 slides

**Dónde se ve:** la imagen a pantalla completa al abrir el sitio (rotan cada 5,5 s).

## Especificaciones

| Medida | Valor |
|---|---|
| Dimensiones | **2400 × 1350 px** (exactas) |
| Relación | **16:9 horizontal** |
| Formato | JPEG progresivo, sRGB |
| Calidad | 78–82 |
| Peso máximo | **450 KB** por imagen |

## Archivos (mismo nombre = reemplazo automático)

| Archivo | Qué debe mostrar | Encuadre importante |
|---|---|---|
| `1-portrait.jpg` | Retrato cálido junto al mar (ES LA PRIMERA que ve todo el mundo) | sujeto hacia la derecha (75%), aire arriba |
| `2-wedding.jpg` | Boda — momento emotivo | caras en la banda superior-central |
| `3-couple.jpg` | Pareja en movimiento / risa | centro |
| `4-family-beach.jpg` | Familia en la playa, golden hour | centro |
| `5-family-walk.jpg` | Familia caminando | cuerpos en banda central |

⚠️ El **texto del titular va abajo-izquierda en blanco**: evita fotos quemadas/muy
claras en ese cuadrante o el título no se leerá.

## Flujo recomendado (desde originales sin recortar)

Deja los originales en `hero-src/` (carpeta ignorada por git, admite verticales)
y ejecuta:

```bash
node scripts/gen-hero.mjs        # recorta/optimiza → esta carpeta
node scripts/gen-derivatives.mjs # versiones móvil + placeholders
```
