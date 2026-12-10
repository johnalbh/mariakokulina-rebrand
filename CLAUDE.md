# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Marketing site for **Maria Kokulina Photography** (spelled *Maria*, Ukrainian transliteration) — wedding, couple, family,
vacation and personal-brand photography in Málaga, Marbella and the Costa del Sol. **Astro 5** (static pages + a few
on-demand routes) on **Vercel** (https://mariakokulina.com). Published languages: **ES · EN · UK** (`src/i18n/index.ts`).
Maria edits the site herself: **`/es/?editar`** (edit mode: page texts typed directly on the site), **`/keystatic`**
(page photos, lists, settings — and every text as a form), **`/admin`** (portfolio albums) and **`/admin/seo`** (every
page as it shows in Google, with score + tips), all linked from **`/panel`**. Her guide: `docs/GUIA-MARIA.md`.

## Commands

- `npm run dev` — dev server (http://localhost:4321; Keystatic writes to the files on disk in dev)
- `npm run build` — production build · `npm run preview` — serve it
- `npm run check` — `astro check` (TypeScript + .astro). **Must report 0 errors.**
- `npm test` — Vitest unit tests (`tests/unit/<area>/`, ~1300, ~6 s) · `npm run test:watch` · `npm run test:coverage`
- `npm run test:e2e` — Playwright (`tests/e2e/`, desktop + Pixel 7). Starts its own `astro dev` on port 4410 with
  `E2E=1` (dev toolbar off), no keys: Stripe mock, local stores, panel password `admin`. Saves are intercepted with
  `page.route` — E2E never write to `content/` or `src/data/`. First time: `npx playwright install chromium`.
- `vercel --prod` — deploy (the Vercel project is not yet connected to GitHub; Keystatic in production needs it)
- `node scripts/import-album.mjs --src "<folder>" --title "<title>" [--category wedding] [--location …] [--date …] [--slug …] [--cover N] [--draft] [--limit N]`
  — bulk-import a folder as an album (EXIF order, 1600/960/480 px, no grading; the 1600 px one is watermarked). Goes to Supabase when
  `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are exported, else to the local store.
- `node scripts/migrate-albums-to-supabase.mjs [--dry-run]` — one-off: local albums → Supabase (idempotent).
- `node scripts/watermark-photos.mjs [--dry-run]` — one-off: stamp Maria's signature on every local album's 1600 px photo
  (`src/lib/albums/watermark.ts`; idempotent via an EXIF marker; uploads and imports are already stamped).
- Port 4321 may be taken by another local project: `npm run dev -- --port 4400`.
- `node scripts/gen-fonts.mjs` — re-download self-hosted fonts · `scripts/gen-logo*.py` — brand logo/avatars.
- **Production env (Vercel):** `ADMIN_PASSWORD`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` (+ run
  `supabase/migrations/20260906120000_albums.sql` once), `PUBLIC_KEYSTATIC_CLOUD_PROJECT`, `GITHUB_CONTENT_TOKEN` +
  `GITHUB_CONTENT_REPO` (edit mode). See `.env.example`.

## Source layout

```
content/                 Keystatic data (YAML): settings, home, weddings, testimonials, cities/*
keystatic.config.ts      Keystatic schema (every translatable field = { es, en, uk })
src/
  i18n/index.ts          LANGS, Lang, DEFAULT_LANG, LANG_META, isLang, langPaths
  i18n/strings.ts        UI microcopy dictionary (nav, buttons, form labels, SEO templates) → strings(lang)
  lib/cms/               content loader (index.ts: tags every { es, en, uk } field with its ref) · format.ts (tr, rich,
                         paragraphs — shared with the browser) · image.ts · edit.ts + content-store.ts (edit-mode
                         saves: validate, apply, write to disk or commit to GitHub) · keystatic-url.ts
  lib/seo/               urls.ts (pageUrl, alternates, absoluteUrl, PATHS) · schema.ts (JSON-LD builders) · snippet.ts
  lib/albums/            album model (types.ts: localized, cover, photoSrcset, photoAlt, albumTile, slugify), store.ts
                         (picks backend.ts impl: supabase-store.ts / local-store.ts), normalize.ts (POST validation),
                         images.ts (sharp sizes), auth.ts (HMAC token, isAdmin), api.ts (shared route responses)
  lib/booking/           booking flow: session catalogue, validation/contact (checkout input), Stripe, Supabase,
                         Cal.com, notifications · booking UI copy: components/booking/copy.ts
  lib/selection/codec.ts visitor shortlist ↔ ?s= link (deflate-raw + base64url, limits, own-photo URL whitelist,
                         photo or whole-album items); summary.ts («1 álbum · 3 fotos»); shared by browser and server
  lib/botid/             Vercel BotID: routes.ts (the protected { path, method } list, shared), client.ts
                         (protectRequests(), production only), check.ts (isBot(), fails open)
  lib/http.ts            json(), CDN cache headers, publicOrigin() (trusted origin only), scriptJson()
  layouts/Layout.astro   document shell: SeoHead, fonts, WhatsApp float, mobile CTA, site script
  components/layout/     Header (+ side menu), Footer, LangSwitch
  components/seo/        SeoHead (all <head> SEO)
  components/sections/   PhotoStrip, Testimonials, FaqSection, NumberedSteps, HeroIntro, CtaBand, CarouselNav,
                         InquireForm, InstagramStrip
  components/ui/         Icon, HeartMark, CmsImg, CmsText (CMS text + data-cms ref), SectionHead
  components/album/      AlbumCard, AlbumPhotoCell (one photo + ♡ of an album grid), AlbumPostBar (mobile carousel bar),
                         AlbumLightbox · components/admin|booking — React islands
                         (admin/albums/: AlbumList, AlbumEditor + EditorParts/hooks/helpers, PhotoGrid,
                         Sortable = dnd-kit drag & drop, upload.ts = resize + upload pool)
  scripts/               client TS modules: site, menu, home, album, lightbox, carousel, photo-guard, analytics, seen-albums,
                         selection/ (store.ts = localStorage shortlist, like.ts = the ♡ shared by album grid + lightbox,
                         bar.ts = top bar, page.ts = /seleccion),
                         inline-edit/ (edit mode, lazy-loaded: editor.ts wires inline.ts, save.ts, values.ts,
                         page.ts, store.ts, bar.ts, panel.ts, api.ts; index.ts is the entry)
  styles/index.css       imports the partials in cascade order (tokens → base → header → sections → footer →
                         pages → responsive → album → lightbox → selection). admin.css / booking.css are page-specific.
  pages/                 [lang]/{index, bodas, fotografa/[city], portafolio/[slug], reservar, seleccion}, panel, admin,
                         api/*, sitemap.xml.ts, index (root redirect), retrit-po-retushi (standalone RU landing),
                         disk/[...path] (old client-gallery links → Wfolio)
docs/                    SEO.md · GUIA-MARIA.md · ESTRATEGIA-BODAS.md · historical briefs/specs
tests/                   unit/<area>/ (Vitest) · e2e/ (Playwright) · setup.ts
```

## Architecture

- **Content (Keystatic).** Pages never hard-code editorial copy: they read `home`, `weddings`, `testimonials`,
  `settings`, `cities` from `src/lib/cms` and translate with `tr(field, lang)` (falls back es → en). Titles accept
  `*word*` (bronze `<em>`) and newlines via `rich()`. Photos are referenced as `/src/assets/cms/...` and rendered with
  `cmsImage()` → `<CmsImg>` (astro:assets WebP srcset, never upscaled, LQIP background). Storage:
  `PUBLIC_KEYSTATIC_CLOUD_PROJECT` → Keystatic Cloud, `PUBLIC_KEYSTATIC_GITHUB_REPO` → GitHub, else local (dev only).
  Every production save is a git commit → redeploy. `astro.config.mjs` excludes `@keystatic/astro/api` from Vite's
  dep pre-bundling (it imports `astro:env/server`).
- **Edit mode (`?editar`)** — every CMS text is rendered with `<CmsText as="h2" field={h.about.title} kind="rich" />`
  (`kind`: plain · rich · paras), which adds `data-cms="home:about.title"` (file:path, from a non-enumerable symbol
  set by the loader). `src/scripts/site.ts` lazy-imports `src/scripts/inline-edit/` only with `?editar` (or the
  per-tab `mk-edit` flag): Maria logs in with the `/admin` token, clicks a text (contentEditable plaintext-only, raw
  `*em*`/newlines), edits the other languages in a side panel; pending edits live in `localStorage` until «Guardar» →
  `POST /api/admin/content`. The server only changes **existing `{ es, en, uk }` leaves** (no blocks), checks `base`
  for conflicts (409 → Maria picks), and writes with `js-yaml` `dump()` defaults = Keystatic's format: local disk in
  dev, one GitHub commit (Git Data API, `GITHUB_CONTENT_TOKEN`) in production. Never pass pre-translated strings for
  CMS text to components — pass the field so it stays editable.
- **UI microcopy** (menu, buttons, form labels, category names, city/album SEO templates) lives in
  `src/i18n/strings.ts`: `const s = strings(lang); s.nav.menu; s.city.title(inCity)`. Add a key there, in all three
  languages, instead of inline ternaries.
- **Albums** — each portfolio tile is an album. `src/lib/albums/store.ts`: **Supabase** when `SUPABASE_URL` +
  `SUPABASE_SERVICE_ROLE_KEY` are set (table `albums`, document in `data` jsonb, public bucket `albums`), otherwise the
  **local store** (`src/data/albums.json` + `public/photos/albums/<slug>/`, writable only in `astro dev`). Categories:
  wedding · couple · family · portrait · commercial. `[lang]/portafolio/[slug].astro` is SSR, so admin changes show
  immediately; the static home grid re-fetches `GET /api/albums` on load (`src/scripts/home.ts`, cloning the
  `<template id="pfTileTpl">`). The 15 albums in `albums.json` are the current local set (demo + imported).
- **Browsing like Instagram (mobile first)** — home portfolio: the next row appears by itself when «Cargar más» comes
  near (3 times, then the button; resets on tab change) and albums published since the visitor's first visit get a
  «Nuevo» badge (`scripts/seen-albums.ts`, localStorage `mk-albums-seen`; opening an album clears it). Album page
  (`scripts/album.ts`): on ≤640 px each album is an Instagram-style post: its photos in a horizontal scroll-snap
  carousel, all in one frame (`--post-r` = `postRatio()`, the median photo ratio clamped 2:3…3:2, photos contained),
  with `AlbumPostBar.astro` below (windowed dots, «♡ Me gusta el álbum» = the whole album as one shortlist entry,
  «n / total»; a sideways swipe on that bar also changes photo); or a grid (`.album-views` toggle, localStorage
  `mk-album-view`). In the carousel, like Instagram: a double tap (< `DOUBLE_TAP_MS` = 350 ms) saves the photo
  (add-only; Ukraine-flag heart `.album-burst` pops and floats away), and after that every further tap less than
  `LIKE_STREAK_MS` (700 ms) after the previous one beats it again (`tapRhythm()` in `selection/like.ts`, shared with
  the viewer: before it, the odd tap of a rhythm opened the vertical viewer). A single tap opens the viewer once the
  second tap can no longer come (not if the carousel has moved to another photo meanwhile); a saved photo shows its
  ♡ in the corner (`.album-heart`, hidden on unsaved ones), which removes it. The first album of a visit shows «Toca
  dos veces para guardarla» on its first photo (`.album-tap-hint`, sessionStorage `mk-album-tap-hint`). In the grid
  and on wide screens a tap/click on a photo opens the viewer at once. «Sigue bajando» (`#albumScrollHint`) shows if the visitor hasn't scrolled after 3 s and
  goes away on the first scroll. Reaching the end loads the next
  published album below (`#albumFeedData` = the others in order, `GET /api/albums/[slug]` → `<template
  id="albumChapterTpl">`, 404s skipped, «Has visto todos los álbumes» at the end); the album in view sets the URL
  (`replaceState`), tab title (`pageTitle`), language links and fires `track('album_next')` once per album.
- **Viewer (`scripts/lightbox.ts`)** — wide screens with a mouse: one photo, arrows, thumbnails, a click on the photo
  toggles it in the shortlist. Touch screens and ≤760 px (`VERTICAL_QUERY`): `.is-vertical`, photos stacked in
  `#albLbReel` with `scroll-snap` (swipe up/down, ↑/↓ keys; only index-1…index+2 get their `src`), album title on
  top, «♡ Me gusta» + `#albLbCount` below like an Instagram post, «Desliza hacia arriba» hint once; a double tap on
  the photo saves it (add-only, `tapRhythm()`: the heart beats again on each further tap; a single tap does nothing;
  «♡ Me gusta» toggles), and tapping the background doesn't close there: use ✕.
- **Admin** — `/admin` (noindex, robots `Disallow`): `AlbumAdmin.tsx` → `/api/admin/login` (`ADMIN_PASSWORD`,
  `admin` in dev; HMAC token 12 h), `/api/admin/albums`, `/api/admin/upload` (sharp → 1600/960/480 px). The browser
  first shrinks each photo to ≤2400 px JPEG (Vercel's 4.5 MB body limit), uploads 3 at a time with progress, accepts
  drag-and-drop and saves the album when done. Photo `alt` is generated per language by `photoAlt()`.
- **BotID** (Vercel, Basic) — `POST /api/admin/login` and `POST /api/checkout` start with `if (await isBot())` →
  403. The browser signs those requests: whoever calls them runs `protectRequests()` first (`useAdminSession`,
  `inline-edit/api.ts`, `checkoutClient.ts`); it is a no-op outside the production build, and only edit mode/admin/
  booking bundles include it. Add a new protected route to `lib/botid/routes.ts` **and** call `isBot()` in it.
  Locally and in tests `checkBotId()` answers human (`tests/setup.ts` mocks `botid/server`).
- **Booking** — `[lang]/reservar` (`BookingFlow`) and `WeddingFlow` on `/bodas` → `/api/checkout` (Stripe Checkout,
  mock mode without keys) → `/reservar/gracias` (noindex). Stripe webhook: `/api/webhooks/stripe`.
- **Client JS** — Astro-bundled TypeScript modules in `src/scripts/` (no `is:inline` code except the root redirect).
  Page data is passed via `<script type="application/json" id="…">`. Carousels: `data-carousel="cards|pages"` with
  `data-track/prev/next/counter`. Lightbox: `openLightbox({ title, meta, photos }, index)`. Custom analytics events
  go through `track()` (`scripts/analytics.ts`): `selection_add`, `selection_send`, `selection_copy`, `album_next`.
- **Shortlist («preselección»)** — visitors save any photo with ♡: on the album grid (`.album-heart`, one click), in
  the mobile carousel (double tap on the photo) or in the viewer (the «♡ Me gusta» button; with a mouse a click on
  the photo toggles it, on touch a double tap saves it). «♡ Me gusta el álbum» (mobile post bar) saves a whole album
  as ONE entry: `{ src/thumb: its cover, title, album: slug, count }` (`albumItem()` in `selection/like.ts`); items
  are identified by `itemKey()` (src, or `album:<slug>`) and counted with `countText()` (`lib/selection/summary.ts`,
  Intl.PluralRules + `strings.selection.countWords`: «1 álbum · 3 fotos»; the bar reads them from `#selBarWords`).
  The bar appearing never moves the page (`selection/bar.ts` compensates its height via `jumpBy()`: no
  `behavior:'instant'`, which Safari may reject) and its first-save tip lets touches through. It lives in
  `localStorage` (`scripts/selection/store.ts`) and shows in a sticky top bar (`#selBar` in `Layout`, hidden while
  empty; `selectionBar` prop). `/[lang]/seleccion/` (SSR, noindex) is the editable view (per-item note, name,
  message; an album card is a stacked cover with «Álbum completo · 49 fotos» linking to the album) whose WhatsApp
  button carries a `/[lang]/seleccion/?s=…` link: the whole shortlist is encoded in the link
  (`lib/selection/codec.ts`), no database. Opening that link renders the read-only view Maria sees. Only photo URLs
  of the site itself (and valid album slugs) are accepted.
- **Photo protection** — the 1600 px version of every album photo carries Maria's signature (`lib/albums/watermark.ts`,
  EXIF marker `mk-watermark-v1`); grids use only the 480/960 px versions (`photoSrcset`). `scripts/photo-guard.ts`
  (every page, via `site.ts`) blocks the context menu/drag/long-press and Ctrl/Cmd+S/U, shows `#guardToast`
  (copyright notice) on those attempts and on capture shortcuts (PrintScreen also overwrites the clipboard), hides
  the lightbox photo while the window is unfocused, and print CSS hides photos. Screenshots can't be prevented.
- **Client galleries (Wfolio)** — Maria delivers photos in Wfolio galleries and has sent clients links like
  `mariakokulina.com/disk/<gallery>`. `src/pages/disk/[...path].ts` (SSR, any method) answers every `/disk/…` with a
  301 to the same path + query on `https://mariakokulina.wfolio.pro` (CDN-cached), so old and future galleries keep
  working. Not an `astro.config` `redirects` entry: the Vercel adapter doesn't carry `[...path]` into an external URL.
- **Retreat landing** `/retrit-po-retushi/` — standalone RU page with its own WhatsApp number and images
  (`public/photos/retreat/`); uses `Layout` with `standalone` (own canonical, no hreflang).

## SEO

Everything is in `src/lib/seo/` + `src/components/seo/SeoHead.astro`; full description in **`docs/SEO.md`**.
Page titles/descriptions come only from `src/lib/seo/pages.ts` / `album.ts` (resolved by `snippet.ts`); they are edited
with a live Google preview (`googleSnippet()` Keystatic field, album editor) and audited in `/admin/seo`.
Pages pass `title`, `description`, `path`, `image` and `schema` (JSON-LD nodes) to `Layout`; SeoHead emits canonical,
hreflang (+ x-default → en), Open Graph (1200 px JPG with dimensions), Twitter and one JSON-LD `@graph`
(WebSite + LocalBusiness/ProfessionalService on every page; FAQPage, Service, BreadcrumbList, ImageGallery per page).
`/sitemap.xml` is generated on demand (static pages + cities + every published album with its photos as
`<image:image>`), cached 1 h on the CDN. Private routes are `noindex` and disallowed in `public/robots.txt`.

## Conventions

- **iPhone taps:** a `:hover` rule that reveals something (opacity → 1, visibility → visible) makes iOS spend the
  first tap on the hover: put it inside `@media (hover: hover)` (`tests/unit/site/public-styles.test.ts` checks it).
  Tappable photo surfaces set `-webkit-tap-highlight-color: transparent` (no gray flash) and `user-select: none`; a
  horizontal scroller sets `overflow-y: hidden` (with `overflow-x: auto` alone, y computes to `auto`). Heart
  animations (`sel-beat`, `sel-burst`) move only transform/opacity, with per-keyframe curves (no `linear` steps).
- **Design rules:** photos are never filtered, tinted, veiled or zoomed; the bronze `--accent` is only for small-caps
  labels and the emphasised word in titles (no italics there); the only italic is the footer subtitle.
  Palette and fonts: `src/styles/tokens.css`.
- **WhatsApp** is the single CTA channel. Number and default message: `content/settings.yaml`
  (Keystatic → «Ajustes y contacto»); build links with `waLink()` / `waDefault(lang)`.
- **Positioning** (`docs/ESTRATEGIA-BODAS.md`): *multilingual + emotional* — "photographed in the language of your
  emotions". Lead with weddings + vacation.
- New languages: add to `LANGS`/`LANG_META`, to every entry in `strings.ts`, and a field in `keystatic.config.ts`'s `t()`.
- **Inline JSON in `<script>`** (JSON-LD, page data for scripts) goes through `scriptJson()` from `src/lib/http.ts`
  (escapes `<`, so a CMS/album text with `</script>` can't break out). Never `JSON.stringify` straight into `set:html`.
- **LCP preload:** pass `preload.sizes` to `Layout` equal to the `sizes` of the image it preloads, or the browser
  downloads the photo twice.
- **Edit mode stays out of visitors' pages:** `inline-edit` is a dynamic import and its CSS is injected as text
  (`?inline`); a plain `import './x.css'` there would be linked on every page.
- **Tests:** every bug fix gets a test that fails without it. Unit tests per area in `tests/unit/{albums,admin,booking,
  cms,edit-mode,i18n,seo,site}` (DOM tests start with `// @vitest-environment happy-dom`; `.astro` via the Container
  API); `tests/unit/cms/content-integrity.test.ts` validates every `content/*.yaml` against the Keystatic schema
  (an odd number of `*` in a text fails it).
- Run `npm test`, `npm run check` and `npm run build` before committing (`npm run test:e2e` for UI changes).
