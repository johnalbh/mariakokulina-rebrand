# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Static landing page for Maria Kokulina Photography (Malaga/Marbella, Costa del Sol). No build system, no framework, no dependencies — pure vanilla HTML/CSS/JS served as-is.

**To preview:** open `index.html` in a browser or run `python3 -m http.server 8080`.

## Architecture

Three files, single page:

- **`index.html`** — page structure with `data-i18n="key"` attributes on all user-visible text
- **`styles.css`** — dark theme using CSS custom properties (`--bg`, `--primary`, `--card`, etc.)
- **`app.js`** — all runtime logic: i18n, session planner, WhatsApp link generation

### i18n system

All copy lives in the `i18n` object in `app.js`, keyed by locale (`en`, `ru`, `uk`). Each locale contains string keys plus arrays for planner dropdowns (`types`, `locations`, `timelines`). The `t(key)` function reads from `i18n[currentLang]` with English fallback. Language choice is persisted in `localStorage` under `mk-lang`.

To add a new translatable string:
1. Add a `data-i18n="newKey"` attribute to the HTML element
2. Add `newKey: "..."` to all three locale objects in `app.js`

### Session planner pricing logic

`calculateRecommendation()` builds a price estimate from:
- `packageMap[sessionType]` — base price per session type
- `locationExtra[location]` — surcharge per location (€0–40)
- `timelineExtra[timeline]` — urgency adjustment (−10 to +30)
- People surcharge: `max(0, people - 2) * 10`

The planner result renders a WhatsApp link with session details pre-filled in the message.

### WhatsApp CTAs

`WHATSAPP_NUMBER` at the top of `app.js` is the single source of truth for the contact number. All three CTA buttons (`bookNowTop`, `bookNowHero`, `bookNowFinal`) are updated via `updateWhatsAppMainLinks()` on every language switch.
