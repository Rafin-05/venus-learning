---
name: Venus Learning
description: A dark plum AI e-learning platform — one violet accent on deep plum surfaces.
colors:
  primary: "#a78bfa"
  primary-hover: "#bda6fc"
  accent-ink: "#1d1030"
  accent-soft: "rgba(167,139,250,0.14)"
  neutral-bg: "#17101d"
  surface: "#211726"
  surface-2: "#2a1e31"
  inset: "#1b1322"
  line: "#382a40"
  line-strong: "#4c3a56"
  text: "#f3eef3"
  muted: "#b3a5ba"
  faint: "#8d7f94"
  ok: "#9fd6ae"
  ok-bg: "#1e2e22"
  ok-line: "#33523d"
  warn: "#f0c979"
  warn-bg: "#3a2c14"
  danger: "#f3b8b8"
  danger-bg: "#3a1d24"
  danger-line: "#5c2b33"
  tag-bg: "#2e2138"
  tag-text: "#d8cbf7"
typography:
  display:
    fontFamily: "'Playfair Display', Georgia, serif"
    fontSize: "clamp(44px, 5.5vw, 64px)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "'Playfair Display', Georgia, serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.15
  title:
    fontFamily: "'DM Sans', system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.4
  body:
    fontFamily: "'DM Sans', system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.6
  label:
    fontFamily: "'DM Sans', system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: "0.06em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "14px"
  xxl: "16px"
  pill: "999px"
spacing:
  sm: "8px"
  md: "16px"
  lg: "20px"
  xl: "24px"
  section: "64px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
    textColor: "{colors.accent-ink}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
    height: "44px"
  button-soft:
    backgroundColor: "{colors.surface-2}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "10px 18px"
    height: "44px"
  chip:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.pill}"
    padding: "7px 16px"
    height: "36px"
  chip-selected:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.accent-ink}"
    rounded: "{rounded.pill}"
    padding: "7px 16px"
    height: "36px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.text}"
    rounded: "{rounded.xl}"
    padding: "20px"
  input:
    backgroundColor: "{colors.inset}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "12px 14px"
  tag:
    backgroundColor: "{colors.tag-bg}"
    textColor: "{colors.tag-text}"
    rounded: "{rounded.pill}"
    padding: "5px 10px"
---

# Design System: Venus Learning

## Overview

**Creative North Star: "The Plum Study Hall"**

Venus Learning is a quiet, dark study room: deep plum-ink walls, one dark surface, one hairline border, and a single violet accent that marks only what matters — the active nav item, the primary button, the selected chip, the price of a free course. Nothing shouts. Playfair Display speaks only for display headings; DM Sans does everything else. Depth comes from tonal layering — a darker inset, a lighter surface — not from shadows. The system is flat at rest and lifts only when the learner touches something.

The North Star name and the descriptive colour names below were derived from the implemented code, not chosen by the team — rename them freely; the hex values are the authority.

**Key Characteristics:**
- Dark plum, never black: every surface is tinted toward violet.
- One accent (violet), used sparingly and always for action or state.
- Serif display, sans body: Playfair Display for headings, DM Sans for everything else.
- Flat by default: 1px hairline borders, tonal layering, shadows only on hover.
- 8px spacing rhythm, 10–14px radii, one button height (44px).

## Colors

One violet accent on a deep plum ground; status colours are muted tints, never bright.

### Primary
- **Venus Violet** (#a78bfa): The only accent. Primary buttons, active states, selected chips, links on hover, focus rings, and the "Free" price. **The One Accent Rule.** No second accent colour is introduced anywhere in the main system.
- **Violet Light** (#bda6fc): Hover state for the accent only.
- **Violet Ink** (#1d1030): Text on top of the accent (button labels, selected chips).
- **Violet Wash** (rgba(167,139,250,0.14)): Soft accent tint for active backgrounds and the course-card tag.

### Neutral
- **Plum Ink** (#17101d): Page background.
- **Plum Surface** (#211726): Cards, panels, sidebars — the one dark surface.
- **Plum Surface Raised** (#2a1e31): Hover backgrounds, cover placeholders, secondary surfaces.
- **Plum Inset** (#1b1322): Input and field backgrounds — darker than the surface, so fields read as cut in.
- **Plum Line** (#382a40): The one hairline border.
- **Plum Line Strong** (#4c3a56): Borders that must stand out (inputs, chips, hover states).
- **Paper Text** (#f3eef3): Primary text.
- **Muted Plum** (#b3a5ba): Secondary text, descriptions, meta lines.
- **Faint Plum** (#8d7f94): Tertiary text only (timestamps, fine print). Never for 13px body copy — it fails contrast there; use Muted Plum instead.

### Status
- **Leaf** (#9fd6ae on #1e2e22, border #33523d): Success.
- **Amber** (#f0c979 on #3a2c14): Warnings and pending states.
- **Rose** (#f3b8b8 on #3a1d24, border #5c2b33): Errors and danger.

### Named Rules
**The One Accent Rule.** Violet is the only accent. Its rarity is the point — if everything is violet, nothing is.
**The Tinted Neutral Rule.** No pure black, white, or grey appears in the main system. Every neutral is tinted toward violet.

## Typography

**Display Font:** Playfair Display (with Georgia, serif)
**Body Font:** DM Sans (with system-ui, -apple-system, Segoe UI, sans-serif)

**Character:** The pairing is editorial but plain-spoken: a serif that gives headings weight and ceremony, and a clean sans that stays out of the way for reading, forms, and data.

### Hierarchy
- **Display** (700, clamp(44px, 5.5vw, 64px), 1.05, -0.02em): Hero headings only.
- **Headline** (700, 32px, 1.15): Section headings, auth headings, detail-hero headings (44px there).
- **Title** (700, 18px, 1.4): Card titles, panel headings (22px for panel heads, 24–36px for page titles, all Playfair).
- **Body** (400, 16px, 1.6): Everything readable. Descriptions run 14px at 1.6.
- **Label** (700, 12px, 0.06em, uppercase): Eyebrows, table headers, section labels.

### Named Rules
**The Display-Only Serif Rule.** Playfair Display is for display headings only. Body, labels, buttons, and data are always DM Sans.

## Layout

A single centred container (1180px max, 28px gutters, 18px on mobile) on an 8px spacing rhythm. Sections breathe at 64px top and bottom (48px on mobile); cards sit 20px apart in a 3-column grid, 2 columns at 1024px and below, 1 column at 780px and below. Related content groups tightly (8–12px gaps); distinct groups separate generously (20–28px). The learning page is a 275px lesson nav beside the lesson content (64px gap); in Deep Focus the nav is removed and the layout becomes a single full-width column.

## Elevation & Depth

Flat by default. Depth is conveyed by tonal layering — inset fields darker than the surface, raised surfaces lighter — and by 1px hairline borders, not by shadows.

### Shadow Vocabulary
- **Card hover lift** (`box-shadow: 0 12px 28px rgba(0,0,0,0.35)`): Appears only with the card's hover lift (`translateY(-2px)`). No shadow at rest.

### Named Rules
**The Flat-By-Default Rule.** Surfaces are flat at rest. Shadows appear only as a response to state (hover), never as decoration.

## Shapes

Corners are gently rounded, never sharp and never fully round except for pills and avatars: 8px for small controls, 10px for buttons and inputs, 12px for small panels, 14px for cards and panels, 16px for auth, 999px for chips, tags, and pills. Every surface carries a 1px hairline border in Plum Line; borders thicken to Plum Line Strong only on hover or focus. The certificate is the deliberate exception: a paper document, white (#fff) with a double gold border (#d69b55), and it stays white on purpose.

## Components

### Buttons
- **Shape:** 10px radius, one height (44px), 10px 18px padding, 15px semibold text.
- **Primary:** Violet background, Violet Ink text. Hover: Violet Light.
- **Ghost:** Transparent, Plum Line Strong border, Paper Text. Hover: violet border, Raised Surface background.
- **Soft:** Raised Surface background, Paper Text, Plum Line border.
- **Focus:** 2px violet outline, 2px offset, on every button. Disabled buttons fade to 55% opacity.

### Chips
- **Style:** Pill (999px), transparent background, Plum Line Strong border, Muted Plum text, 14px semibold, 36px minimum height.
- **State:** Selected chip is solid Violet with Violet Ink text. Hover: Paper Text with a violet border.

### Cards / Containers
- **Corner Style:** 14px radius, overflow hidden so covers clip to the corners.
- **Background:** Plum Surface.
- **Shadow Strategy:** Flat at rest; soft shadow only on hover (see Elevation & Depth).
- **Border:** 1px Plum Line; Plum Line Strong on hover; Violet when focused within.
- **Internal Padding:** 20px for course cards, 24px for panels.

### Inputs / Fields
- **Style:** Plum Inset background, Plum Line Strong border, 10px radius, 12px 14px padding, Paper Text.
- **Focus:** Border turns Violet. Placeholder text is Faint Plum.
- **Error / Disabled:** Error banners use Rose on Rose background with a Rose border; disabled controls fade to 55% opacity.

### Navigation
- **Style:** 68px tall (64px on mobile), sticky, Plum Ink background, 1px Plum Line bottom border. Links are 14px semibold Muted Plum in 8px 12px pills; hover and current page use Raised Surface with Paper Text.

### Tags
- **Style:** Pill (999px), Tag background (#2e2138), Tag text (#d8cbf7), 12px semibold, 5px 10px padding. Inside course cards the tag uses Violet Light text on Violet Wash.

## Do's and Don'ts

### Do:
- **Do** use Violet only for action, selection, and state.
- **Do** keep surfaces flat with 1px Plum Line borders and tonal layering.
- **Do** use Playfair Display for display headings and DM Sans for everything else.
- **Do** keep the 8px rhythm and the 1180px container.
- **Do** keep the certificate white with its double gold border — it is a paper document, not a screen surface.

### Don't:
- **Don't** introduce a second accent colour, a gradient, or glass/blur decoration in the main system.
- **Don't** use pure black, white, or grey neutrals outside the certificate.
- **Don't** nest cards inside cards.
- **Don't** use Faint Plum for 13px body copy — it fails contrast; use Muted Plum.
- **Don't** copy the learner-dashboard space theme (starfield, glass panels, orange/violet/tan gradients, PR #45) outside the learner dashboard — it is a scoped exception, not the system.
- **Don't** use gradient text or emoji as icons.
