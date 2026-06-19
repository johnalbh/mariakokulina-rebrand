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
- `node scripts/gen-placeholders.mjs` — regenerate labeled placeholder images (uses `sharp`)

## Architecture

- **`src/pages/[lang]/index.astro`** — the single landing page. `getStaticPaths()` generates `/en/ /es/ /ru/ /uk/`.
  `const d = ui[lang]` pulls copy. Some strings are inline `lang === 'en' ? … : …` ternaries (hero, gallery, booking).
  Sections in order: hero · gallery hall (`#gallery-hall`) · services (`#services`) · before/after (`#edit`) ·
  about (`#about`) · pricing (`#pricing`) · testimonials · FAQ (`#faq`) · final CTA · booking-flow modal · footer.
  Holds the client-side gallery/lightbox/booking JS (inline `define:vars`) and the per-page `FAQPage` JSON-LD.
- **`src/pages/index.astro`** — root redirect (`localStorage['mk-lang']` → `navigator.language` → `en`). Valid: `en,es,ru,uk`.
- **`src/pages/retrit-po-retushi.astro`** — standalone **RU-only** landing for a retouching retreat/course. Uses a
  **different WhatsApp number** and its own `/photos/retreat/` images. Not linked from the main nav.
- **`src/layouts/Layout.astro`** — `<head>` (title/description, canonical, `hreflang` en/es/ru/uk/x-default, Open Graph
  + Twitter, `og:image`, favicon) and the site-wide **JSON-LD** (`LocalBusiness`/`ProfessionalService`). Also the
  global UI scripts (scroll progress, custom cursor, film grain, reveal-on-scroll, counters, parallax) and floating WhatsApp.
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
