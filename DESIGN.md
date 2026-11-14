---
name: Maria Kokulina Photography
description: White editorial pages, a warm serif voice and one bronze word, so the photographs can speak first.
colors:
  white: "#FFFFFF"
  paper-2: "#F7F7F7"
  paper-warm: "#FBF5F1"
  ink: "#4F4D49"
  ink-2: "#332F2F"
  gray-2: "#6E6B66"
  gray: "#9B9B9B"
  gray-light: "#C1C1C1"
  accent: "#8F6B40"
  rose: "#C1A2A2"
  contrast: "#1E1E1E"
  line: "#EBEBEB"
  line-soft: "rgba(79,77,73,0.1)"
  success: "#5A8A6A"
  ua-blue: "#0057B7"
  ua-yellow: "#FFD700"
typography:
  display:
    fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif"
    fontSize: "clamp(2.3rem, 1.2rem + 3.8vw, 5.4rem)"
    fontWeight: 400
    lineHeight: 1.04
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif"
    fontSize: "clamp(1.7rem, 1rem + 1.9vw, 2.7rem)"
    fontWeight: 400
    lineHeight: 1.06
    letterSpacing: "-0.01em"
  title:
    fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif"
    fontSize: "clamp(1.15rem, 1rem + 0.55vw, 1.4rem)"
    fontWeight: 500
    lineHeight: 1.06
  lede:
    fontFamily: "'Cormorant Garamond', Georgia, 'Times New Roman', serif"
    fontSize: "clamp(1.3rem, 1rem + 1.1vw, 1.7rem)"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "'Manrope', system-ui, -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "clamp(15.5px, 1vw + 0.5rem, 17px)"
    fontWeight: 400
    lineHeight: 1.75
  label:
    fontFamily: "'Tenor Sans', 'Manrope', sans-serif"
    fontSize: "0.7rem"
    fontWeight: 400
    letterSpacing: "0.24em"
  button:
    fontFamily: "'Manrope', system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 600
    letterSpacing: "0.06em"
  wordmark:
    fontFamily: "'Cormorant Garamond', Georgia, serif"
    fontSize: "clamp(1.25rem, 1rem + 0.9vw, 1.7rem)"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.3em"
rounded:
  none: "0"
  pill: "50%"
spacing:
  gutter: "clamp(0.4rem, 0.8vw, 0.6rem)"
  section: "clamp(4.5rem, 9vw, 7.5rem)"
  container: "min(1240px, 90%)"
  container-narrow: "min(820px, 88%)"
  measure: "64ch"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "1rem 1.9rem"
  button-primary-hover:
    backgroundColor: "{colors.ink-2}"
    textColor: "{colors.white}"
  button-outline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "1rem 1.9rem"
  button-outline-hover:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
  button-on-dark:
    backgroundColor: "{colors.white}"
    textColor: "{colors.contrast}"
    rounded: "{rounded.none}"
    padding: "1rem 1.9rem"
  filter-tab:
    backgroundColor: "transparent"
    textColor: "{colors.gray-2}"
    rounded: "{rounded.none}"
    padding: "0.6rem 1.1rem"
  filter-tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
  input-underline:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    padding: "0.7rem 0"
  whatsapp-float:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.pill}"
    size: "48px"
  band-dark:
    backgroundColor: "{colors.contrast}"
    textColor: "{colors.white}"
---

# Design System: Maria Kokulina Photography

## Overview

**Creative North Star: "A Letter from Maria"**

The site reads like a personal letter written on good white paper. Most of the page is quiet: white space, warm
grey ink and fine grey lines. Maria's photographs lead, and her words around them stay calm and personal. Each heading
is set in Cormorant Garamond with a single word picked out in Old Bronze, like a word she underlined by hand. Small
uppercase labels in Tenor Sans act as the letterhead. The letter is signed off in a near-black band (the booking
form and the footer), where the voice gets closer and more direct.

The system is restrained but not cold. There are no rounded cards, gradients, glass effects or decorative shadows. Hierarchy
comes from the size of the serif type, generous vertical air (sections breathe at 72–120 px) and 1 px lines in
`line`. Colour is almost entirely neutral: bronze is the one written accent, dusty rose is a quiet secondary mark, and
both are always small. The only touches of strong colour are inside the brand heart, which fills with the Ukrainian
flag. That is a deliberate, personal signature and not a palette.

The site came out of three rounds of redesign (Sept 2026). It mixes the airy white of a fine-art wedding editorial site,
the tall centred header, full-bleed hero and 3-column gallery of Maria's earlier site, and her original serif
pairing with the two-colour (charcoal + bronze) headline treatment.

**Key Characteristics:**
- Pure white canvas, warm grey ink (never pure black text), 1 px hairlines for structure.
- Serif display and headings, with one bronze emphasised word per title, set upright and never in italics.
- Square corners everywhere. The only circles are the WhatsApp button and the photo-hover heart.
- Photos shown exactly as delivered: no filters, tints, gradients or zoom.
- Near-black `contrast` bands close the page: the availability form and the footer.
- Slow, soft motion: 0.3 s colour transitions and a 0.9 s reveal on scroll, all on one ease-out curve.

## Colors

A warm-neutral paper-and-ink palette with one written accent (bronze) and one quiet mark (rose).

### Primary
- **Old Bronze** (`accent`): the "second ink". It colours the single emphasised word in h1/h2/h3 (`<em>`, upright),
  every small-caps `.label`, service-card style lines, process numbers, FAQ "+" marks, the active language, the
  featured wedding collection's top rule, and hover states on text links (`.link-cta`, card titles, city links).
  Never use it for large surfaces or button fills.

### Secondary
- **Dusty Rose** (`rose`): a quiet mark, not a text colour on white. Used for the 32 px rule above centred text
  blocks, the "·" separators in label rows, and inside dark bands as the accent in place of bronze (labels,
  emphasised words, link hovers, active language, footer social icons, input focus line).

### Neutral
- **White Paper** (`white`): the page canvas, light lightbox, mobile CTA bar and header.
- **Soft Paper** (`paper-2`): image placeholders/LQIP backgrounds, the about block, wedding "destino" block, booking
  summaries.
- **Warm Paper** (`paper-warm`): the underlay band behind the destinations carousel and text selection.
- **Warm Ink** (`ink`): body text, headings, primary button fill, focus outline.
- **Deep Ink** (`ink-2`): hero h1 and primary button hover.
- **Warm Gray** (`gray-2`): secondary paragraphs, ledes, captions.
- **Mist Gray** (`gray`): tertiary metadata, form labels, rating lines, inactive language.
- **Pale Gray** (`gray-light`): placeholders only.
- **Night Band** (`contrast`): the dark bands (availability form, footer, side menu panel). Text on it uses white
  at 0.42–0.9 opacity steps instead of new grays.
- **Hairline** (`line`) / **Soft Hairline** (`line-soft`): every border and divider; `line-soft` on tinted
  backgrounds and for the scrolled-header bottom edge.
- **Success Green** (`success`): booking confirmations only.

### Named Rules
**The One Underlined Word Rule.** A heading gets at most one bronze emphasised word, written `*word*` in Keystatic.
Bronze is never italic and never a background.

**The Rose Changes Place Rule.** On white, the accent is bronze. On the Night Band, the accent is rose. Never put the two
side by side.

**The Flag Lives in the Heart Rule.** Ukrainian blue `ua-blue` and yellow `ua-yellow` appear only inside the
heart mark, split in half horizontally, as the brand's personal signature. They never become UI colours.

## Typography

**Display Font:** Cormorant Garamond (with Georgia, Times New Roman)
**Body Font:** Manrope (with system-ui)
**Label Font:** Tenor Sans (with Manrope)

**Character:** A literary, high-contrast serif carries every heading and quote. A clean, open humanist sans keeps the reading
easy. The two are joined by Tenor Sans in widely tracked capitals, which works like a letterhead. All three are self-hosted
(`src/styles/fonts.css`).

### Hierarchy
- **Display** (400, `clamp(2.3rem → 5.4rem)`, 1.04): the hero sentence on the home page. Interior page heroes use
  `clamp(2.1rem → 3.7rem)` at 1.12.
- **Headline** (400, `clamp(1.7rem → 2.7rem)`, 1.06, balanced wrap): section h2s, centred under a label.
- **Title** (500, `clamp(1.15rem → 1.4rem)`): h3s. Card titles step up to 1.3–1.8 rem at weight 400
  (service cards, wedding collections, album captions, city links).
- **Lede / Quote** (serif 400, `clamp(1.3rem → 1.7rem)`, 1.5, in `gray-2`): intro statements, testimonials (in `ink`),
  FAQ questions, the scarcity line on the availability form (in bronze).
- **Body** (Manrope 400, 15.5–17 px fluid, 1.75): paragraphs, capped at 64ch (`measure`); centred blocks at 40 rem.
- **Label** (Tenor Sans 400, 0.6–0.7 rem, 0.2–0.3em tracking, uppercase, bronze): section eyebrows, card style lines,
  badges, lightbox meta.
- **UI caps** (Manrope 500–600, 0.66–0.8 rem, 0.06–0.2em tracking, uppercase): buttons, nav, filter tabs, inline CTAs.
- **Wordmark** (Cormorant 500, uppercase, 0.3em tracking): "MARIA KOKULINA" in the header, footer and menu.

### Named Rules
**The Single Italic Rule.** The footer subtitle (`.footer-sub`) is the only italic text on the site. `em` is reset to
upright everywhere else.

**The Serif Speaks, the Sans Explains Rule.** Anything emotional (headings, quotes, prices, menu links, FAQ
questions) is serif. Anything functional (body, buttons, labels, forms) is sans.

## Layout

- **Containers:** `container` (max 1240 px at 90% width) for most sections. `container-narrow` (820 px) for FAQ and
  text-heavy blocks. Centred text blocks and section heads are capped at 40 rem.
- **Vertical rhythm:** every section uses `section` padding (72–120 px). Section heads sit 40–64 px above their content.
- **Photo grids:** photo strips and the Instagram row use a tight white `gutter` (6–10 px). The portfolio grid is
  3 columns of square covers with generous gaps (32–56 px rows) and the caption *below* the photo, never on it. It drops to
  2 columns at 900 px and below. Album pages use a dense 4 → 3 → 2 column grid of 4:5 photos with a 6 px gap.
- **Hero:** a full-bleed 16:9 photo (max 84svh) with the serif sentence placed over its light area at left. Below 720 px
  the photo becomes 3:4 and the text drops underneath, centred. A 6-frame 3:4 strip variant scrolls sideways with
  snap on phones.
- **Carousels:** services and destinations are horizontal scroll-snap tracks with serif arrows and a counter, and no
  visible scrollbars.
- **Header:** sticky and white, a 3-column grid (MENU · centred wordmark stack · Inquire + languages). Interior pages use
  a compact one-line variant. At 820 px and below the right side hides and the wordmark goes to one line.
- **Mobile:** at 720 px and below, a fixed bottom CTA bar (WhatsApp square + full-width ink button) replaces the
  floating WhatsApp button once it appears.
- **Breakpoints in use:** 1024, 980, 900, 820, 760, 720, 640, 560 px.

## Elevation & Depth

The system is flat. Depth comes from tone (white → Soft Paper → Night Band) and from 1 px hairlines, never from
stacked shadows. There are only two shadows, and both are functional: a soft lift under the floating WhatsApp
button so it reads above photos, and a 1 px ring around the small flag icons. Overlays (side menu, lightbox) use a
full-screen scrim or an opaque white sheet rather than raised cards.

### Shadow Vocabulary
- **Float lift** (`box-shadow: 0 6px 24px -10px rgba(51,47,47,0.35)`): the floating WhatsApp button only.
- **Flag ring** (`box-shadow: 0 0 0 1px rgba(0,0,0,0.12)`): language flag chips.
- **Active thumb** (`box-shadow: inset 0 0 0 2px accent`): the selected lightbox thumbnail.

### Named Rules
**The Paper Doesn't Float Rule.** Cards, tiles and panels never get a drop shadow. To separate something, use a hairline
or a tonal band.

## Shapes

Square corners everywhere (`rounded.none`). Buttons, tabs, inputs, cards, photos, badges and the lightbox controls
are all sharp rectangles. The only round forms are the 48 px WhatsApp button, the 54 px white disc that holds the
hover heart, the booking "thanks" check, and the small outlined bullet circles in wedding collection lists. Forms are
drawn with lines more than with boxes. Site inputs are a single bottom rule, and cards in lists are separated by a top
rule instead of being enclosed.

## Components

### Buttons
Refined and restrained: uppercase Manrope with slight tracking, sharp corners, a 1 px ink frame.
- **Shape:** square (0), padding 1rem × 1.9rem.
- **Primary:** Warm Ink fill, white text. Hover deepens to Deep Ink.
- **Outline (default `.btn`):** transparent with a 1 px ink border. Hover fills with ink and white text.
- **On dark band:** white fill, Night Band text. Hover goes to Soft Paper.
- **Inline CTA (`.link-cta`):** small tracked caps with a hairline underline. On hover the text and line turn bronze and
  the arrow gap widens.
- **Transitions:** 0.3 s on background, colour and border using the shared ease.

### Chips / Filter tabs
- **Style:** tracked caps in Warm Gray with a hairline border, square.
- **State:** hover darkens the border and text to ink. Active is a solid ink fill with white text. Tabs only filter the
  one portfolio grid.

### Cards / Containers
- **Service card:** a 4:5 photo with no frame, a serif title, a bronze style line, body text, and a footer row
  separated by a hairline that holds "from €X" (price in serif) and a caps CTA. The CTA turns bronze on card hover.
- **Wedding collection:** no box, only a top hairline (1.5 px bronze when featured), a bronze caps badge, a serif
  name and a list with outlined bronze dot bullets.
- **City link:** a top-hairline row that turns bronze on hover.
- **Background:** white or Soft Paper. No radius, no shadow.

### Inputs / Fields
- **Site forms (availability):** transparent with only a 1 px bottom line in `line` and Mist Gray caps labels. On focus the
  line turns bronze (rose on the Night Band). No outline box.
- **Booking flow:** full 1 px hairline boxes, square, white. On focus the border turns ink. Errors are a small red
  line of text underneath.

### Navigation
- **Header:** "MENU" (two-line icon + tracked caps) on the left, the stacked wordmark (heart · MARIA KOKULINA ·
  tagline) centred, and "Inquire" plus the language switcher on the right. When scrolled, it gets a soft hairline.
- **Side menu:** a Night Band panel slides in from the left (0.6 s) over a 30% scrim. It holds large Cormorant links
  (2–3.4 rem, hover rose), small caps sub-links at 52% white, and a brand block with social icons. Full width at 820 px and below.
- **Language switch:** caps codes with flag chips. Inactive is gray at 70%, active is bronze, and on dark it is rose.

### Photo tile with heart (signature)
Portfolio covers, album photos and hero frames. At rest the photo is untouched. On hover or keyboard focus, a 28%
Night Band veil fades in (0.35 s) and a white disc with the outlined brand heart appears in the centre. A moment
later the heart fills with the Ukrainian flag. This is the only overlay ever placed over a photograph. Photos also
disable selection, dragging and the long-press menu.

### Lightbox
An opaque white sheet with the photo contained at full height and a thumbnail rail on the right (a horizontal row on mobile).
Square, semi-white controls with hairline borders turn ink on hover. The caption sits in a white chip, with the serif
title above the bronze meta line.

### WhatsApp float and mobile CTA bar
A 48 px white circle with a hairline border and the float lift, which turns ink on hover and shows a dark caps tooltip. On
phones it gives way to a fixed bottom bar: an outlined WhatsApp square and a full-width ink booking button.

## Do's and Don'ts

### Do:
- **Do** show every photograph exactly as delivered: correct aspect ratio, `object-fit: cover`, with a Soft Paper
  placeholder while loading.
- **Do** give each heading at most one bronze emphasised word (upright), and keep labels in bronze Tenor Sans caps.
- **Do** separate content with 1 px hairlines and tonal bands instead of boxes and shadows.
- **Do** switch the accent to rose inside the Night Band, and use white at stepped opacities for secondary text there.
- **Do** keep corners square on every new component.
- **Do** reuse the shared ease `cubic-bezier(0.22, 1, 0.36, 1)` with 0.3 s state changes and respect reduced motion.

### Don't:
- **Don't** put filters, tints, gradients, zoom or text overlays on photos at rest. The hover veil + heart is the
  single allowed overlay, and only on hover or focus.
- **Don't** use italics anywhere except the footer subtitle, and don't use two colours plus italic in one headline.
- **Don't** use bronze or rose as a fill for buttons or large areas, or use pure black (#000) for text.
- **Don't** introduce rounded cards, pill buttons, drop-shadowed panels or new accent hues.
- **Don't** use the Ukrainian flag colours anywhere outside the heart mark.
- **Don't** shrink labels into tiny ultra-tracked caps below 0.56 rem. That look was tried and rejected.
