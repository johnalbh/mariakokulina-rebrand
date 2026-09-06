# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Marketing site for **Mariia Kokulina Photography** (spelled *Mariia*, Ukrainian transliteration) — wedding, couple, family, vacation and personal-brand
photography in Málaga, Marbella and the Costa del Sol. Built with **Astro 5** (static output), deployed to
**Vercel** at https://mariakokulina.com. Multilingual: **ES · EN · UK** (Russian is disabled: its strings remain in `ui.ts` and the `L(en, es, ru, uk)` helper, but `LANGS` in `src/i18n/ui.ts` drives routes, hreflang, sitemap and the switch).

## Commands

- `npm run dev` — dev server (http://localhost:4321)
- `npm run build` — static build to `dist/`
- `npm run preview` — serve the built site
- `vercel --prod` — deploy to production
- `node scripts/gen-derivatives.mjs` — **run after replacing any photo**: responsive variants (-800/-1200) + LQIP placeholders (`src/data/lqip.json`)
- `node scripts/gen-sitemap.mjs` — regenerate `public/sitemap.xml` after adding/removing pages
- `node scripts/gen-hero.mjs` — crop hero images from originals in `hero-src/`: the wide 16:9 hero (`hero-wide.jpg` + `-1200`) and the 6 × 750×1000 3:4 frames — **natural colour, no grading**
- `node scripts/gen-fonts.mjs` — re-download self-hosted fonts (only if families/weights change)
- `node scripts/gen-placeholders.mjs` — regenerate labeled placeholder images (uses `sharp`)
- `node scripts/import-album.mjs --src "<folder>" --title "<title>" [--category wedding] [--location ...] [--date ...] [--slug ...] [--cover N] [--draft] [--limit N]`
  — bulk-import a folder of photos as a portfolio album: sorts by EXIF capture time, renames to `<slug>-001.jpg`,
  writes 1600 px + 480 px thumbs (no grading) and registers the album. Uploads to Supabase instead when
  `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are exported.
- **Production env for albums/admin (Vercel → Settings → Environment Variables):** `ADMIN_PASSWORD`, `SUPABASE_URL`,
  `SUPABASE_SERVICE_ROLE_KEY`; then run the SQL in `supabase/migrations/20260906120000_albums.sql` once.
- Photo specs per section live in `public/photos/*/README.md` (drop-in replacement by filename)

## Architecture

- **`src/pages/[lang]/index.astro`** — the home page. `getStaticPaths()` generates `/en/ /es/ /ru/ /uk/`.
  `const d = ui[lang]` pulls copy; most newer strings use the inline `L(en, es, ru, uk)` ternary helper.
  Sections in order (a mix of the reference site francescaresciniti.com / Flothemes "Rosemary 2" and the previous
  live site mariakokulina.com): **big full-bleed hero** `hero-wide.jpg` (16:9, the hat portrait; on phones the 3:4
  `p-1-portrait.jpg` via `<picture>`) with the serif H1 over the pale left area, **no veil** · **strip of 6 vertical
  3:4 frames** `p-*.jpg` (3 per row on tablet, horizontal swipe on mobile) · intro text block (pretitle + trust
  line) · about block on `--paper-2` (`#about`) ·
  portfolio: **gallery like the old wfolio site — 3 columns of square tiles with the caption underneath**, only
  the first row rendered visible, a "Load more" button reveals (and lazy-loads) the next row; tabs filter
  (`#portfolio`, lightbox) ·
  experiences (`#services`, cards: serif title + bronze small-caps style line + "from €" foot) · destinations
  carousel → city pages (`#destinos`) ·
  testimonials (text only) · process (`#process`) · FAQ (`#faq`, with `FAQPage` JSON-LD) · inquire form
  (`#inquire`, a **dark `.band-dark` contrast band** like the old site, WhatsApp for weddings / booking route for
  sessions) · Instagram grid. Client JS lives in an inline `define:vars` script.
- **`src/pages/[lang]/bodas/index.astro`** — weddings page: 6-frame photo strip hero, collections (**no prices shown**;
  the `price` field stays in the data but is not rendered), destination,
  process, testimonials, FAQ (+JSON-LD) and the `WeddingFlow` React island (`#reserve`).
- **`src/pages/[lang]/reservar/`** — transactional booking (`BookingFlow` island, Stripe/Cal.com/Supabase libs in
  `src/lib/booking/`); `gracias.astro` is the `noindex` thank-you page.
- **Albums (portfolio projects)** — each portfolio tile is an album. Data layer in `src/lib/albums/` (`types.ts`,
  `store.ts`, `auth.ts`): **Supabase backend** when `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY` are set (table
  `albums` with the album document in `data` jsonb + public bucket `albums`; migration in
  `supabase/migrations/20260906120000_albums.sql`), otherwise a **local store** (`src/data/albums.json` + files in
  `public/photos/albums/<slug>/`, writable only in `astro dev`). Categories: wedding · couple · family · portrait ·
  commercial. Public pages: `src/pages/[lang]/portafolio/[slug].astro` (SSR, `prerender = false`: justified rows of
  large photos like the old wfolio albums; any photo opens the shared lightbox) and `GET /api/albums` +
  `GET /api/albums/[slug]` (the static home grid refreshes itself on load, so admin changes show without a redeploy).
  The **shared lightbox** is `src/components/AlbumLightbox.astro` + `public/js/album-lightbox.js`
  (`window.AlbumLightbox.open({title, meta, url, photos}, index)`): large photo, arrows, swipe, numbered thumbnails
  on the right. On the home, clicking a cover goes to the album page; the lightbox opens from there. The 7 albums in `albums.json` are
  **demo seeds** built from the placeholder photos.
- **Hidden admin** — `/admin` (noindex, `Disallow` in robots.txt, not linked): React island
  `src/components/admin/AlbumAdmin.tsx` → `/api/admin/login` (password from `ADMIN_PASSWORD`, `admin` in dev; HMAC
  token valid 12 h), `/api/admin/albums` (list/create/update/delete) and `/api/admin/upload` (sharp resizes to
  1600 px + 480 px thumb). Create project → upload photos → pick cover (★) → order (← →) → "Publicado" → Guardar.
- **`src/pages/index.astro`** — root redirect (`localStorage['mk-lang']` → `navigator.language` → `en`). Valid: `en,es,ru,uk`.
- **`src/pages/retrit-po-retushi.astro`** — standalone **RU-only** landing for a retouching retreat/course. Uses a
  **different WhatsApp number** and its own `/photos/retreat/` images. Not linked from the main nav.
- **`src/components/Header.astro` / `Footer.astro`** — tall sticky header (MENÚ trigger · heart mark + wordmark +
  tagline centred · Inquire + languages; compacts on scroll via `is-scrolled`; the heart fills with the Ukrainian
  flag on hover) that opens the **dark side-panel
  overlay menu** (big serif links + small-caps sub-links + brand block, `--contrast` background), and a centred
  **dark** footer. Both build language-switch links that **preserve the current path** (`/es/bodas` → `/en/bodas`).
- **`src/layouts/Layout.astro`** — `<head>` (title/description, per-page canonical + `hreflang` via the `path` prop,
  Open Graph + Twitter, `ogImage`/`preloadImage`/`noindex` props, favicon) and the site-wide **JSON-LD**
  (`LocalBusiness`/`ProfessionalService`). Also global UI scripts (sticky header, reveal-on-scroll, counters),
  the floating WhatsApp button and the sticky **mobile CTA bar** (rendered when the page passes `mobileCta="#anchor"`).
- **`src/i18n/ui.ts`** — **single source of truth for copy.** A typed `Locale` interface + `ui` object with the 4 locales.
  To add a string: add the key to `interface Locale`, then to all 4 locales, then reference `d.<key>` in the page.
- **`src/styles/global.css`** — the whole design system + component styles. Palette from the reference site: pure
  white canvas, `--ink` #4F4D49 text, `--gray-2`/`--gray` secondary text, `--rose` #C1A2A2 for details (underlines,
  icons, active), `--line` #EBEBEB dividers, `--paper-2` #F7F7F7 light blocks, `--contrast` #1E1E1E dark bands.
  **Two-colour combination:** `--accent` #8F6B40 (bronze) is the second colour — small-caps labels (Tenor Sans) and
  the highlighted word in titles (`h1 em, h2 em` → bronze, **no italics**). Legacy tokens (`--ivory`, `--charcoal`,
  `--gold`, `--rose-cta`…) are aliases for `booking.css`. Fonts: Cormorant Garamond (titles, wordmark, menu) +
  Manrope (body) + Tenor Sans (labels). **Rules:** photos are never filtered, tinted, veiled or zoomed; the only
  italic on the site is the footer subtitle (`.footer-sub`).
- **`public/photos/`** — `portfolio/` (main site) and `retreat/`. **Currently labeled placeholders** — see
  `FOTOS-NECESARIAS.md` for the photo brief. Replace a placeholder by dropping a real file with the same name.

## Conventions

- **WhatsApp** is the single CTA channel. The number lives in `const WA` at the top of `[lang]/index.astro`
  (the retreat page has its own). CTAs build `wa.me` links with a pre-filled, localized message.
- **SEO** assets live in `public/`: `sitemap.xml` (with hreflang alternates), `robots.txt`, `favicon.svg`.
- **Positioning** (see `ESTRATEGIA-BODAS.md`): the differentiator is *multilingual + emotional* — "photographed in
  the language of your emotions." Lead with weddings + vacation; the EN/RU/UK reach is the moat vs local competitors.

## Notes

- The root-level `index.html`, `app.js`, `styles.css` were the original vanilla prototype — **removed**; the Astro
  app fully supersedes them. (Recoverable from git history if ever needed.)
