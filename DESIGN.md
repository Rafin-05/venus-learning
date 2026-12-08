---
name: Venus Learning
description: A space-night AI e-learning platform — glass panels over a twinkling starfield, with orange, violet, and gold accents.
colors:
  primary: "#a78bfa"
  primary-hover: "#bda6fc"
  accent-ink: "#1d1030"
  accent-soft: "rgba(167,139,250,0.14)"
  neutral-bg: "#070b1a"
  plum-bg: "#17101d"
  surface: "#211726"
  surface-2: "#2a1e31"
  inset: "#1b1322"
  glass: "rgba(255,255,255,0.045)"
  glass-line: "rgba(255,255,255,0.09)"
  line: "#382a40"
  line-strong: "#4c3a56"
  text: "#f3eef3"
  muted: "#b3a5ba"
  faint: "#8d7f94"
  space-orange: "#ff8a5c"
  space-gold: "#f5c86b"
  space-mint: "#34d399"
  portal-teal: "#8fd6c2" # retired as a portal voice in the theme unification (feature/unify-theme); kept here only as a record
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
  portal-title:
    fontFamily: "'DM Sans', system-ui, sans-serif"
    fontSize: "34px"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.01em"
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
  portal: "20px"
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
    backgroundColor: "{colors.glass}"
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

**Creative North Star: "The Starfield Study Hall"**

Venus Learning is a night sky you study under: a deep space-navy ground (#070b1a) with a fixed two-layer starfield shared by every page, and glass panels that let the sky show through. Four accent hues share the sky — violet for action, orange for warmth, gold for progress, mint for success — and they cycle by position across cards, stats, and course rows. Playfair Display still speaks for marketing, detail, and auth headings, but every heading inside a workspace portal is DM Sans. Depth comes from glass blur and hover lift, not from solid surfaces.

The North Star name and the descriptive colour names below were derived from the implemented code, not chosen by the team — rename them freely; the hex values are the authority. This file rewrites the earlier plum draft (PR #47): the plum ground, the single accent, and the flat surfaces it described are no longer what the code does, after the space theme went site-wide (PR #48). The plum tokens survive only where the code still uses them — the sidebar surface and field backgrounds.

**Key Characteristics:**
- Space navy, never black: the page ground is #070b1a, lit by stars and planet glows.
- Glass over sky: panels and cards are translucent white (4.5%) with a 12px blur, never solid.
- Four accents that cycle: violet, orange, gold, mint — by list position, not by meaning.
- Serif outside, sans inside: Playfair Display for marketing/detail/auth headings, DM Sans for every portal heading.
- Ambient motion everywhere: twinkling stars and a flowing progress gradient — all disabled under `prefers-reduced-motion`.
- 8px spacing rhythm, 10–20px radii, one button height (44px).

## Colors

A night sky with four accent hues on a space-navy ground; status colours are muted tints, never bright.

### Primary
- **Venus Violet** (#a78bfa): The action accent. Primary buttons, active nav states, selected chips, links on hover, focus rings, and the "Free" price.
- **Violet Light** (#bda6fc): Hover state for the accent only.
- **Violet Ink** (#1d1030): Text on top of the accent (button labels, selected chips).
- **Violet Wash** (rgba(167,139,250,0.14)): Soft accent tint for active backgrounds and the course-card tag.

### Secondary
- **Space Orange** (#ff8a5c): The warmth accent. The ringed planet, the first stripe in every index cycle, the start of the progress gradient.
- **Space Gold** (#f5c86b): The progress accent. The middle of the progress gradient, the third stripe in every index cycle.
- **Space Mint** (#34d399): The success accent. The end of the progress gradient, the third stat stripe, activity checkmarks.
- **Portal Teal** (#8fd6c2, retired as a portal voice in the theme unification, feature/unify-theme): it was the portal voice for workspace eyebrows and "View all" links. Those now use Venus Violet, like the rest of the site. Teal survives only as a tint in the shared starfield glows.

### Neutral
- **Space Navy** (#070b1a): Page background — the html ground the whole sky sits on.
- **Plum Ink** (#17101d): The old ground. The ground token `--bg` is now Space Navy (#070b1a); plum survives only as a secondary surface tint (sidebar/field backgrounds, button hovers).
- **Plum Surface** (#211726): The sidebar surface — the one solid plum surface left in the system.
- **Plum Surface Raised** (#2a1e31): Hover backgrounds and secondary surfaces.
- **Plum Inset** (#1b1322): Input and field backgrounds — darker than the surface, so fields read as cut in.
- **Glass** (rgba(255,255,255,0.045)): Cards, panels, and stats — translucent white over the sky, with a 10–12px blur.
- **Glass Line** (rgba(255,255,255,0.09)): The hairline border on every glass surface.
- **Plum Line** (#382a40): Borders on solid surfaces (sidebar, ghost buttons).
- **Plum Line Strong** (#4c3a56): Borders that must stand out (inputs, chips, hover states).
- **Paper Text** (#f3eef3): Primary text.
- **Muted Plum** (#b3a5ba): Secondary text, descriptions, meta lines.
- **Faint Plum** (#8d7f94): Tertiary text only (timestamps, fine print). Never for 13px body copy — it fails contrast there; use Muted Plum instead.

### Status
- **Leaf** (#9fd6ae on #1e2e22, border #33523d): Success.
- **Amber** (#f0c979 on #3a2c14): Warnings and pending states.
- **Rose** (#f3b8b8 on #3a1d24, border #5c2b33): Errors and danger.

### Named Rules
**The Accent Cycle Rule.** Cards, stats, and course rows cycle orange → violet → gold by list position (`nth-child(3n+1/2/3)`). The cycle encodes position, not meaning — never read a colour as a status.
**The Glass Rule.** Workspace surfaces are glass over the sky, never solid. The sidebar (Plum Surface) and the certificate (white paper) are the only deliberate exceptions.
**The Tinted Neutral Rule.** No pure black, white, or grey appears in the main system. Every neutral is tinted toward violet — except the glass whites, which are translucent over the navy sky.

## Typography

**Display Font:** Playfair Display (with Georgia, serif)
**Body Font:** DM Sans (with system-ui, -apple-system, Segoe UI, sans-serif)

**Character:** The pairing is editorial but plain-spoken: a serif that gives headings weight and ceremony outside the workspaces, and a clean sans that does everything else — including every heading once the learner is inside a portal.

### Hierarchy
- **Display** (700, clamp(44px, 5.5vw, 64px), 1.05, -0.02em): Hero headings only.
- **Headline** (700, 32px, 1.15): Section headings, auth headings, detail-hero headings (44px there).
- **Portal Title** (700, 34px, 1.1, -0.01em, DM Sans): Every workspace page title. Playfair never appears here.
- **Title** (700, 18px, 1.4): Card titles, panel headings (22px for panel heads outside portals, DM Sans inside portals).
- **Body** (400, 16px, 1.6): Everything readable. Descriptions run 14px at 1.6.
- **Label** (700, 12px, 0.06em, uppercase): Eyebrows, table headers, section labels, sidebar group labels.

### Named Rules
**The Portal Sans Rule.** Playfair Display is for headings outside portals only. Inside a portal — page titles, panel heads — headings are always DM Sans.
**The Display-Only Serif Rule.** Body, labels, buttons, and data are always DM Sans, everywhere.

## Layout

A single centred container (1180px max, 28px gutters, 18px on mobile) on an 8px spacing rhythm. Sections breathe at 64px top and bottom (48px on mobile); cards sit 20px apart in a 3-column grid, 2 columns at 1024px and below, 1 column at 780px and below. The workspace is a 220px sidebar beside the content (32px gap) on the same shared sky as the rest of the site; at 850px and below the sidebar becomes a horizontal scroll strip and the workspace stacks to one column. The learning page is a 275px lesson nav beside the lesson content (64px gap); in Deep Focus the nav is removed and the layout becomes a single full-width column.

## Elevation & Depth

Depth is conveyed by glass blur over the sky and by hover lift — a card rises 3–4px and gains a soft shadow when touched. Nothing is flat: every workspace surface is a glass layer above the starfield.

### Shadow Vocabulary
- **Card hover lift** (`box-shadow: 0 18px 36px rgba(0,0,0,0.5), 0 0 0 1px rgba(167,139,250,0.22)` with `translateY(-4px)`): Course cards on hover.
- **Stat hover lift** (`box-shadow: 0 14px 30px rgba(0,0,0,0.45)` with `translateY(-3px)`): Stat cards on hover.
- **Primary button glow** (`box-shadow: 0 8px 22px rgba(167,139,250,0.35)`): Primary buttons on hover.
- **Planet glow** (`box-shadow: 0 0 44px rgba(255,122,69,0.35)`): retired with the ringed planet in the theme unification (feature/unify-theme).

### Named Rules
**The Glass-By-Default Rule.** Surfaces are glass at rest. Shadows appear only as a response to state (hover), never as decoration.

## Shapes

Corners are gently rounded, never sharp and never fully round except for pills and avatars: 8px for small controls, 10px for buttons and inputs, 12px for small panels, 14px for cards, 16px for stats/auth/progress rows, 20px for the workspace panel, 999px for chips, tags, and pills. Every glass surface carries a 1px Glass Line border; solid surfaces keep the 1px Plum Line. The certificate is the deliberate exception: a paper document, white (#fff) with a double gold border (#d69b55), and it stays white on purpose.

## Components

### Buttons
- **Shape:** 10px radius, one height (44px), 10px 18px padding, 15px semibold text.
- **Primary:** Violet background, Violet Ink text. Hover: Violet Light with a violet glow shadow.
- **Ghost:** Transparent, Plum Line Strong border, Paper Text. Hover: violet border, Raised Surface background.
- **Soft:** Raised Surface background, Paper Text, Plum Line border.
- **Focus:** 2px violet outline, 2px offset, on every button. Disabled buttons fade to 55% opacity.

### Chips
- **Style:** Pill (999px), transparent background, Plum Line Strong border, Muted Plum text, 14px semibold, 36px minimum height.
- **State:** Selected chip is solid Violet with Violet Ink text. Hover: Paper Text with a violet border.

### Cards / Containers
- **Corner Style:** 14px radius (16px for stats and progress rows, 20px for the workspace panel), overflow hidden so covers clip to the corners.
- **Background:** Glass (translucent white 4.5%) with a 10–12px blur over the starfield.
- **Shadow Strategy:** Flat at rest; soft shadow plus a 3–4px lift only on hover (see Elevation & Depth).
- **Border:** 1px Glass Line; Violet when focused within. The top edge cycles orange / violet / gold by list position.
- **Internal Padding:** 20px for course cards, 24px for panels.

### Inputs / Fields
- **Style:** Plum Inset background, Plum Line Strong border, 10px radius, 12px 14px padding, Paper Text.
- **Focus:** Border turns Violet. Placeholder text is Faint Plum.
- **Error / Disabled:** Error banners use Rose on Rose background with a Rose border; disabled controls fade to 55% opacity. Date and time pickers use a dark colour scheme.

### Navigation
- **Style:** 68px tall (64px on mobile), sticky, Space Navy at 88% opacity with a 12px blur, 1px Glass Line bottom border. The brand mark sits on a white pill. Links are 14px semibold Muted Plum in 8px 12px pills; hover and current page use a violet wash with Paper Text.
- **Workspace sidebar:** Plum Surface, 14px radius, sticky. Group labels are 11px uppercase Faint Plum; links are 14px semibold, active link gets a violet inset bar and glow. At 850px and below the sidebar becomes a horizontal scroll strip and the labels hide.

### Tags
- **Style:** Pill (999px), Tag background (#2e2138), Tag text (#d8cbf7), 12px semibold, 5px 10px padding. Inside course cards the tag uses Violet Light text on Violet Wash.

### Progress
- **Style:** 7px track on translucent white (18%), radius 6px. The fill is a gradient — orange to gold to mint — sized at 200% and animated in a 4-second flow.
- **Motion:** The gradient drifts (`progress-flow`, 4s, infinite alternate). Disabled under `prefers-reduced-motion`.

### Page titles and the Finance balance
- **Style:** Every page title (portal titles, Explore / course detail heroes, section headings, lesson titles) carries the same highlight: the eyebrow becomes a violet pill (Violet Wash, violet border, Violet Light text) and the title gets a short 64px rule in the orange–gold–mint progress gradient. Panel headings get a shorter 36px violet rule. No new colour, font or theme — the gradient is the documented progress fill.
- **Finance balance:** The existing total balance is the Finance page's focal point — violet-tinted glass, a violet border and glow, and the amount in Violet Light. No new balance display was added; the highlight is on the balance that was already there.
- **Payments:** Learner top-ups accept bKash, Nagad, Rocket and Card, all by manual admin verification (pending until approved). For Card, only the last 4 digits and a payment reference are sent and stored — never a full card number, expiry or CVV, and there is no card gateway. Withdrawals are mobile-wallet only. A paid course is bought from the Finance balance: the full price is deducted from the learner and credited to the instructor, with the 10% platform deduction taken only at instructor withdrawal, as for mentor sessions. Learners cannot withdraw directly; they submit a Learner withdrawal ticket instead.

### eCommerce dashboard language (2026-12-08, feature/ecommerce-dashboard-style)
- **Reference:** a dark eCommerce admin dashboard Rafin sent — grouped icon sidebar, violet active pill, Congratulations card with a gold medal, stat tiles with small charts, an earnings ring, a vertical-bar Revenue Report.
- **Side menu:** 248px sidebar, icon chip (34px, translucent white) + label per row. Hover/focus: violet-soft fill, violet icon chip, row slides 3px right. Active: one filled violet pill, white label, translucent icon chip — no side bar.
- **Congratulations hero (`.dash-hero`):** violet gradient panel, gold medal medallion, one big real headline value (average progress, wallet balance, pending reviews — never the reference's shop figures), one action.
- **Stat tiles:** the existing multicolour KPI cards, plus a small spark bar strip under the value where a real per-item series exists (learner progress per course, instructor enrollments per course).
- **Report bars (`.report-bars`):** vertical bars, one per real value — learner progress per enrolled course, instructor enrollments per month (last 6 months), admin issues per category, judge items per queue. A numbered legend names each bar; all-zero data shows an honest empty state, never fake height.
- **Profile:** the same hero above the profile card, and the profile stat tiles restyle as dashboard KPI tiles with icon chips.
- **Data rule:** every number comes from the existing dashboard / profile / finance APIs. No shop numbers, no invented revenue, orders or winners.

### The Sky
- **Style:** Two fixed starfield layers behind every page — a static sky (eight star clusters plus orange, teal, and violet planet glows) and a twinkling layer (3.6s, opacity 0.15–0.85). Portal pages share the same sky as home; the workspace is no longer a separate boxed card with its own starfield and ringed orange planet (retired in the theme unification, feature/unify-theme).
- **Motion:** All sky animation stops under `prefers-reduced-motion`.

## Do's and Don'ts

### Do:
- **Do** use Violet for action, selection, and state — and Orange, Gold, and Mint only as cycle or progress colours, never as a second action colour.
- **Do** keep workspace surfaces glass with a Glass Line border and a 10–12px blur over the starfield.
- **Do** use Playfair Display for headings outside portals and DM Sans for every heading inside a portal.
- **Do** keep the 8px rhythm and the 1180px container.
- **Do** keep the certificate white with its double gold border — it is a paper document, not a screen surface.
- **Do** stop all sky and progress animation under `prefers-reduced-motion`.

### Don't:
- **Don't** reintroduce solid plum panels or a solid plum page ground — the ground is Space Navy now.
- **Don't** add a fifth accent hue, a gradient, or glass/blur decoration outside the documented sky and panels.
- **Don't** use pure black, white, or grey neutrals outside the certificate.
- **Don't** use Playfair Display inside a portal.
- **Don't** nest cards inside cards.
- **Don't** use Faint Plum for 13px body copy — it fails contrast; use Muted Plum.
- **Don't** use gradient text or emoji as icons.
