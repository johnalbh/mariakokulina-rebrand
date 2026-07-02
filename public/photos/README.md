# 📸 Fotos del sitio — guía general

Las fotos están organizadas **por sección del sitio**. Cada carpeta tiene su propio
`README.md` con las medidas exactas, relación de aspecto, calidad y peso máximo.

## Cómo reemplazar una foto (drop-in)

1. Prepara la foto con las medidas de la guía de su carpeta (o mayores, misma proporción).
2. Guárdala **con el mismo nombre de archivo** que la que reemplaza.
3. Cópiala encima de la existente. Nada más — el sitio la usa automáticamente.
4. Ejecuta `node scripts/gen-derivatives.mjs` para regenerar las versiones
   responsive (móvil) y los placeholders de carga difuminados.

## Carpetas

| Carpeta      | Sección del sitio                                   | Formato base |
|--------------|-----------------------------------------------------|--------------|
| `hero/`      | Slider principal del home (5 slides)                | 2400×1350 · 16:9 |
| `portfolio/` | Galería, servicios, testimonios, Instagram, /bodas  | 1600×2000 · 4:5 |
| `about/`     | Retrato de Maria en "Conoce a Maria"                | 1200×1600 · 3:4 |
| `retreat/`   | Landing rusa del retiro de retoque                  | varios (ver su guía) |

## Reglas generales

- **Formato**: JPEG progresivo, perfil **sRGB** (exportar "para web").
- **Calidad**: 75–82 (más de 85 no se nota y pesa el doble).
- **Sin marcas de agua** ni bordes.
- El brief creativo de qué foto va en cada hueco está en `FOTOS-NECESARIAS.md` (raíz del proyecto).
