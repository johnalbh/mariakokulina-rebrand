# SEO — cómo está montado

Objetivo: que Maria aparezca cuando alguien busca **«fotógrafa de bodas en Marbella»**, **«wedding photographer Málaga»**,
**«весільний фотограф Малага»**… en tres idiomas y en Google Imágenes. Todo el SEO técnico sale de un único sitio:
`src/lib/seo/` + `src/components/seo/SeoHead.astro`.

## 1. URLs e idiomas

| Qué | Dónde | Regla |
|---|---|---|
| Idiomas publicados | `src/i18n/index.ts` (`LANGS`) | `es · en · uk`. Cada página existe en `/<lang>/…/` |
| URL canónica | `pageUrl()` en `src/lib/seo/urls.ts` | Absoluta, con barra final: `https://mariakokulina.com/es/bodas/` |
| hreflang | `alternates()` | Un `<link rel="alternate">` por idioma + `x-default` → inglés |
| Raíz `/` | `src/pages/index.astro` | Redirige al idioma guardado o al del navegador; `noindex, follow` con enlaces a las 3 versiones |
| Páginas sin versión por idioma | `standalone` en el Layout | Canonical propio y sin hreflang (p. ej. `/retrit-po-retushi/`, en ruso) |
| Privadas | `Disallow` en `public/robots.txt` + `noindex` | `/admin`, `/panel`, `/keystatic`, `/api/` (y `noindex` en `/reservar/gracias`) |

## 2. Etiquetas del `<head>` (SeoHead.astro)

Cada página pasa al `Layout` solo `title`, `description`, `path`, `image` y `schema`; SeoHead genera:

- `<title>` y `meta description`: **editables en /keystatic** (bloque «SEO» de Inicio y Bodas). Ciudades y álbumes usan
  plantillas de `src/i18n/strings.ts` (`city.title`, `city.description`, `album.description`).
- `robots`: `index, follow, max-image-preview:large` (permite miniaturas grandes en Google/Discover).
- Open Graph + Twitter: título, descripción, URL canónica, `og:locale` + alternativas e **imagen 1200 px JPG con
  ancho/alto** (`cmsShareImage()`); en Keystatic se puede fijar una «Imagen al compartir» distinta.

## 3. Datos estructurados (JSON-LD)

Un solo `<script type="application/ld+json">` por página con `@graph` (`src/lib/seo/schema.ts`):

| Nodo | Páginas | Para qué |
|---|---|---|
| `WebSite` | todas | Nombre del sitio e idiomas |
| `LocalBusiness` + `ProfessionalService` (+ `founder` Maria) | todas | Ficha local: teléfono, zona (ciudades de content/cities), idiomas, Instagram, valoración |
| `FAQPage` | home, bodas | Preguntas frecuentes (las de /keystatic) |
| `Service` | bodas, ciudades | «Wedding photography» / «Photography» en cada ciudad |
| `BreadcrumbList` | bodas, ciudades, reservar, álbumes | Migas en el resultado de Google |
| `ImageGallery` (+ `ImageObject` por foto) | álbumes | Fotos con su título traducido, para Google Imágenes |

Teléfono, Instagram, rango de precios y nº de reseñas salen de **/keystatic → Ajustes y contacto**.

## 4. Sitemap

`/sitemap.xml` (`src/pages/sitemap.xml.ts`) se genera en cada petición y el CDN lo guarda 1 h:

- páginas fijas + **todas las ciudades** de content/cities, en los 3 idiomas con `xhtml:link` hreflang;
- **cada álbum publicado**, con `lastmod` y todas sus fotos como `<image:image>` (Google Imágenes).

Un álbum nuevo de /admin o una ciudad nueva de /keystatic entran solos. `robots.txt` lo declara.

## 5. Imágenes

- Fotos de páginas: `astro:assets` genera WebP en varios anchos (`srcset` + `sizes`), nunca por encima del original,
  con `width/height` (sin saltos de diseño) y un fondo difuminado mientras cargan. Sin filtros.
- La foto principal (LCP) de cada página se precarga (`preload`) y va con `fetchpriority="high"`.
- `alt`: traducido. Álbumes → «Título, Lugar (3/25)» (`photoAlt()`); fotos de páginas → campo «Descripción» en Keystatic.

## 6. SEO local

- Una página por ciudad (`/fotografa/<ciudad>/`) con texto propio, rincones, testimonio y CTA; enlazadas desde el pie
  de todas las páginas y desde el carrusel de destinos.
- Para añadir una ciudad: **/keystatic → Ciudades → +**. Aparece en la web, el pie, el sitemap y el `areaServed`.

## 7. Lista de comprobación al publicar

1. Título de unos 55–60 caracteres y descripción de 150–160 en los 3 idiomas (lo recuerda la ayuda del campo en Keystatic).
2. Fotos nuevas con su «Descripción» rellenada.
3. Tras desplegar: [Rich Results Test](https://search.google.com/test/rich-results) de la home, `/es/bodas/` y un álbum.
4. En Google Search Console: enviar `https://mariakokulina.com/sitemap.xml` (una vez) y revisar «Páginas» e «Imágenes».
5. Ficha de Google Business: mismo nombre, teléfono y web que en «Ajustes y contacto».
