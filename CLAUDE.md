# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Marketing site for **Maria Kokulina Photography** — wedding, couple, family, vacation and personal-brand
photography in Málaga, Marbella and the Costa del Sol. Built with **Astro 5** (static output), deployed to
**Vercel** at https://mariakokulina.com. Multilingual: **EN · ES · RU · UK**.

## Commands

- `npm run dev` — dev server (http://localhost:4321)
- `npm run build` — static build to `dist/`
- `npm run preview` — serve the built site
- `vercel --prod` — deploy to production
- `node scripts/gen-derivatives.mjs` — **run after replacing any photo**: responsive variants (-800/-1200) + LQIP placeholders (`src/data/lqip.json`)
- `node scripts/gen-sitemap.mjs` — regenerate `public/sitemap.xml` after adding/removing pages
- `node scripts/gen-hero.mjs` — crop/optimize hero slides from originals in `hero-src/`
- `node scripts/gen-fonts.mjs` — re-download self-hosted fonts (only if families/weights change)
- `node scripts/gen-placeholders.mjs` — regenerate labeled placeholder images (uses `sharp`)
- Photo specs per section live in `public/photos/*/README.md` (drop-in replacement by filename)

## Architecture

- **`src/pages/[lang]/index.astro`** — the home page. `getStaticPaths()` generates `/en/ /es/ /ru/ /uk/`.
  `const d = ui[lang]` pulls copy; most newer strings use the inline `L(en, es, ru, uk)` ternary helper.
  Sections in order: hero (editorial **filmstrip** of 5 vertical frames `p-*.jpg`; 3 on tablet, 1 on mobile; rotating phrases) · statement ·
  portfolio tabs + lightbox (`#portfolio`) · experiences (`#services`) · about (`#about`) · testimonials +
  credentials · process (`#process`) · FAQ (`#faq`, with `FAQPage` JSON-LD) · inquire form (`#inquire`, WhatsApp
  for weddings / booking route for sessions) · Instagram strip. Client JS lives in an inline `define:vars` script.
- **`src/pages/[lang]/bodas/index.astro`** — weddings page: collections/pricing, destination, process, before/after,
  testimonials, FAQ (+JSON-LD) and the `WeddingFlow` React island (`#reserve`).
- **`src/pages/[lang]/reservar/`** — transactional booking (`BookingFlow` island, Stripe/Cal.com/Supabase libs in
  `src/lib/booking/`); `gracias.astro` is the `noindex` thank-you page.
- **`src/pages/index.astro`** — root redirect (`localStorage['mk-lang']` → `navigator.language` → `en`). Valid: `en,es,ru,uk`.
- **`src/pages/retrit-po-retushi.astro`** — standalone **RU-only** landing for a retouching retreat/course. Uses a
  **different WhatsApp number** and its own `/photos/retreat/` images. Not linked from the main nav.
- **`src/components/Header.astro` / `Footer.astro`** — fixed header with overlay side-menu, and footer. Both build
  language-switch links that **preserve the current path** (`/es/bodas` → `/en/bodas`).
- **`src/layouts/Layout.astro`** — `<head>` (title/description, per-page canonical + `hreflang` via the `path` prop,
  Open Graph + Twitter, `ogImage`/`preloadImage`/`noindex` props, favicon) and the site-wide **JSON-LD**
  (`LocalBusiness`/`ProfessionalService`). Also global UI scripts (sticky header, reveal-on-scroll, counters),
  the floating WhatsApp button and the sticky **mobile CTA bar** (rendered when the page passes `mobileCta="#anchor"`).
- **`src/i18n/ui.ts`** — **single source of truth for copy.** A typed `Locale` interface + `ui` object with the 4 locales.
  To add a string: add the key to `interface Locale`, then to all 4 locales, then reference `d.<key>` in the page.
- **`src/styles/global.css`** — the whole design system + component styles. Palette is warm editorial:
  `--ivory`, `--charcoal` (warm near-black), `--gold` (luxury), and `--rose`/`--rose-soft`/`--rose-deep`
  (romance/emotion accent for wedding — used in testimonials, final CTA, button hovers).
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
