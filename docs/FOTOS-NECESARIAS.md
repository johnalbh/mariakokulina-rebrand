> **Documento histórico (sept. 2026).** Ya no se sustituyen fotos por nombre de archivo: las fotos de las páginas se
> cambian en `/keystatic` y los álbumes en `/admin` (ver `docs/GUIA-MARIA.md`). Se conserva como brief creativo.

# 📸 Fotos que necesita María — brief de imágenes

**Estado actual:** todos los huecos de imagen del sitio tienen ahora un **placeholder etiquetado**
(fondo oscuro + texto dorado indicando qué foto va en cada sitio). Los originales de muestra se
respaldaron en `.image-samples-backup/` (no se sube a git).

**Cómo reemplazar (drop-in, sin tocar código):**
1. Entrega cada foto con el **mismo nombre de archivo** de la tabla.
2. Cópiala en `public/photos/portfolio/` (o `public/photos/retreat/`) sobrescribiendo el placeholder.
3. `npm run build` y listo. (No hace falta editar código: las rutas ya apuntan a esos nombres.)

**Formato:** JPG, sRGB, calidad alta, lado largo ≥ el indicado. Verticales en **4:5** salvo donde se diga.

---

## 1) Sitio principal — 12 fotos (prioridad 🔴 alta primero)

| Prioridad | Archivo | Categoría | Orientación | Mín. px | Dónde aparece | Qué foto |
|:--:|---|---|---|---|---|---|
| 🔴 | `w2.jpg` | **Foto principal** | Horizontal 16:9 | 2400×1350 | Hero (fondo a pantalla completa), `og:image`, tarjeta "Viaje" | La imagen MÁS fuerte: pareja/novios o paisaje con persona, luz cálida Costa del Sol |
| 🔴 | `portrait1.jpg` | **Retrato de María** | Vertical 3:4 | 1200×1600 | Sección "Sobre mí" + galería Retratos | María mirando a cámara, cálido, cercano |
| 🔴 | `w5.jpg` | **Boda** | Vertical 4:5 | 1600×2000 | Galería Boda, miniatura hero, antes/después, CTA final, reserva, tarjeta Boda | Foto estrella de boda (ceremonia o novios) |
| 🔴 | `couple1.jpg` | **Pareja / Love story** | Vertical 4:5 | 1600×2000 | Galería Love Story, miniatura hero, antes/después, testimonio, reserva, tarjeta Pareja | Pareja al atardecer, emoción real |
| 🔴 | `family2.jpg` | **Familia** | Vertical 4:5 | 1600×2000 | Galería Familia, miniatura hero, testimonio, reserva, tarjeta Familia | Momento familiar natural (risas, no posado) |
| 🔴 | `w4.jpg` | **Marca personal** | Vertical 4:5 | 1600×2000 | Galería Marca, miniatura hero, testimonio, reserva, tarjeta Marca | Retrato profesional/branding (Puerto Banús/Marbella) |
| 🟠 | `w1.jpg` | Boda | Vertical 4:5 | 1600×2000 | Galería Love Story / Boda | 2ª foto de boda (detalle, baile, beso) |
| 🟠 | `w3.jpg` | Retrato / Boda | Vertical 4:5 | 1600×2000 | Galería Retratos / Marca | Retrato editorial o novia |
| 🟠 | `w6.jpg` | Familia | Vertical 4:5 | 1600×2000 | Galería Familia | Familia en exterior (Mijas/playa) |
| 🟠 | `w7.jpg` | Pareja | Vertical 4:5 | 1600×2000 | Galería Familia / Marca | Pareja en playa / paseo |
| 🟡 | `portrait2.jpg` | Retrato | Vertical 4:5 | 1600×2000 | Galería Retratos | 2º retrato editorial |
| 🟡 | `family1.jpg` | Familia / Retrato | Vertical 4:5 | 1600×2000 | Galería Retratos / Familia | Familia o retrato de niños |

> **Nota antes/después:** la sección "La Edición" usa `w5`, `couple1` y `family2` como pares
> antes/después. Si quieres mostrar el contraste real de edición, entrega para esas 3 una versión
> **SIN editar** y otra **editada** (lo coordinamos al integrarlas).

---

## 2) `og:image` — tarjeta para compartir (opcional pero recomendado)

Hoy la previsualización al compartir en WhatsApp/Instagram/Facebook usa `w2.jpg`. Lo ideal es una
**tarjeta dedicada 1200×630** (horizontal) con una foto fuerte + logo/nombre. Si no, se queda con `w2`.

---

## 3) Página del retiro de retoque (`/retrit-po-retushi`, en ruso) — 10 imágenes

Solo si se mantiene esa página. Mismo sistema (mismos nombres en `public/photos/retreat/`):

| Archivo | Orientación | Qué foto |
|---|---|---|
| `img1-main.jpg` | Vertical 4:5 | Imagen principal del retiro |
| `img2.png` … `img10` (jpg/png) | Horizontal 4:3 | Ejemplos de color/edición, antes-después, estilo, práctica |

(Existen además `hero.jpg`, `experience.png`, `profile.png`, `gallery1.jpg` en disco pero **no se usan**
actualmente en la página.)

---

## 4) Rediseño editorial 2026 — assets y contenido a confirmar

El sitio se rediseñó a un estilo **editorial de luz cálida** (marfil dominante, foto protagonista).
El portafolio ahora es **curado por categoría** (6 fotos/categoría: Bodas · Parejas · Familia · Retratos)
— *menos imágenes, mejores*. Mismos nombres de archivo de la tabla de arriba.

**Tono / color (clave para que las bodas "se sientan").** Cada placeholder lleva ahora una **tira de
muestras de color** + nota con el *grade* objetivo, **igual para todas** (la consistencia ES la marca):
`warm film · soft contrast · ivory · natural skin · no cold blues`. En claro: blancos cálidos (no puros),
piel natural, verdes apagados, sombras marrón-cálido suaves, baja saturación, **sin azules fríos**.
(Los textos del placeholder están en inglés para cualquier fotógrafo/retocador.)

**Medidas + peso (web rápida).** Cada placeholder muestra ahora sus **dimensiones exactas en px**, el
formato (JPG/PNG) y el **peso máximo recomendado** (p. ej. `1600 × 2000 px · JPG · max 500 KB`). Entregar
cada foto **a esas dimensiones y por debajo de ese peso** (JPG sRGB calidad ~80) mantiene el sitio ligero
en móvil. El hero es la imagen más pesada permitida; el resto, más ligeras.

**Logos de prueba social (reemplazar placeholders):** en `public/press/` hay 4 SVG temporales
(`fearless.svg`, `ispwp.svg`, `press-1.svg`, `press-2.svg`). Sustituir por los **logos reales**:
- `fearless.svg` → logo real de Fearless Photographers (membresía).
- `ispwp.svg` → logo real de ISPWP (membresía).
- `press-1.svg`, `press-2.svg` → logos reales de las **publicaciones/prensa** donde apareces.

**Contenido a confirmar (hoy con placeholder en la web):**
- **Colecciones de boda** (sección "Colecciones"): precios "desde" e inclusiones — hoy `€1.400 / €2.400 / €3.600`
  con horas, nº de fotógrafos, álbum, etc. **de ejemplo**. Ajustar a los reales.
- **Países de destino** (sección "Destino"): hoy "España, Europa y el mundo". Concretar si quieres.
- **Testimonios:** nombre + lugar + foto. Confirmar que los 3 actuales son reales (o sustituir).

---

## Resumen rápido
- **Mínimo para lanzar:** las **6 fotos 🔴** (hero, María, boda, pareja, familia, marca).
- **Sitio completo:** **12 fotos** del portfolio principal.
- **+10** si se conserva la página del retiro.
- Mantener **nombres exactos** = reemplazo sin tocar código.
