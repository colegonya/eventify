---
name: Greek Social Calendar
description: A plain, quiet system in the manner of Google and Apple Calendar, for a chapter's events, budget, and contacts
colors:
  paper: "#FFFFFF"
  paper-line: "#E4E6EA"
  surface-1: "rgba(28, 28, 26, 0.035)"
  surface-2: "rgba(28, 28, 26, 0.06)"
  brand-primary: "#1E3A5F"
  brand-accent: "#B8892B"
  brand-accent-deep: "#7A5A17"
  brand-ink: "#1C1C1A"
  foreground: "#1C1C1A"
typography:
  page-title:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.125rem, 1.25rem from md"
    fontWeight: 600
  title:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 600
    lineHeight: 1.2
  label:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "0.02em"
  body:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.4
  figures:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontFeature: "tnum"
    fontWeight: 500
rounded:
  none: "0px"
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "20px"
components:
  button-primary:
    backgroundColor: "{colors.brand-primary}"
    textColor: "computed contrast"
    rounded: "{rounded.md}"
  field:
    backgroundColor: "brand-ink at 5%"
    rounded: "{rounded.md}"
  panel:
    backgroundColor: "{colors.paper}"
    border: "1px {colors.paper-line}"
    rounded: "{rounded.lg}"
---

# Design System: Greek Social Calendar

One look for the whole app, set by the calendar (December 2026), which follows Google Calendar and Apple Calendar. It replaces the earlier "wall planner" system and its masthead band.

## Principles

- **Quiet surface, colored data.** White ground, gray fields, thin borders. Saturated color belongs to event categories and to the brand's primary color on the things you act on.
- **Neutral by design.** No crests, letters or party motifs. Every chapter sets its own colors in Settings, so nothing may depend on the default palette.
- **Controls answer.** Every clickable thing changes on hover, responds at once when pressed, and shows a skeleton or a pending label while it waits. If it looks clickable, it is.
- **Nothing runs off the side.** Long names wrap or end in an ellipsis. `e2e/awkward-data.spec.mjs` checks every page at four sizes.

## Shared pieces

Use these before writing new classes.

| Piece | Where |
|---|---|
| Buttons, fields, labels, panels, section titles, error banners | `src/components/ui.js` |
| Page spacing and title row | `src/components/Page.jsx` |
| Loading placeholders | `src/components/Skeleton.jsx` |
| Sentences under section titles, shared with their skeletons | `src/components/intros.js` |

## Color

- `brand-primary` marks primary buttons, today, the selected tab, focus rings and progress bars. Text on it is always `text-brand-primary-ink`, which is computed. Never `text-white`: a chapter can pick a pale color.
- `brand-accent` marks "pending approval" only, at 25% with `brand-accent-deep` text.
- `brand-ink` is text. Use `/75` or `/70` for secondary text and `/65` at the palest. Anything lighter fails contrast on white.
- `brand-ink/5` fills fields and hovers. `paper-line` draws every border.
- Red, amber and green are fixed, never brand colors: conflicts, over budget, contact status. Always pair them with words or an icon.

## Type

Geist throughout. Hierarchy comes from size and weight.

- **Page title:** `text-lg`, `md:text-xl`, semibold, an `<h2>` (the app's name in the header is the `<h1>`).
- **Section title:** `text-base` semibold, an `<h3>`.
- **Body and controls:** `text-sm`. Fields are `text-base` on phones, so iOS doesn't zoom in.
- **Hints and table headings:** `text-xs`.
- **Money and counts:** `tabular-figures`, right-aligned in a column.

## Layout

- A page opens with one row: its title on the left, its controls on the right. On a phone the controls move below.
- Content is a stack of sections, `gap-5` apart. Settings and Categories stop at `max-w-5xl`.
- Tables become cards below `md`. Tables use fixed column widths so one long name can't push the others out.
- Put `min-w-0` on anything that holds a name inside a flex or grid row.

## Shape and depth

- Fields and buttons: `rounded-lg` (8px). Panels: `rounded-xl` (12px) with a border and no shadow. Dialogs: `rounded-2xl` (16px).
- Shadows are for things that float: dialogs, menus, the phone's add button, an event being dragged, the primary button in the calendar's sidebar.
- Don't put a bordered panel inside another. Divide it with `divide-y divide-paper-line`.

## Components

- **Buttons:** one primary (filled) per area. Secondary buttons have a border, quiet ones are text that turns gray behind on hover. "+ Add something" in a list is a text button in the brand color. Removing a row is a ✕ with an `aria-label` that names the row.
- **Fields:** gray fill, no border, a 2px ring on focus. The label sits above.
- **Dialogs:** a header that stays put, with ✕ on the left, Delete and Save on the right. A sheet on phones.
- **Autosaved pages:** no Save button. A small pill at the bottom says Saving, Saved, or what's missing.
- **Contact status:** a pale red, amber or green field with a dot and the words.
- **Budget chart:** a ring with a list of names, amounts and percentages beside it. Nothing is shown only on hover.
- **Calendar:** weeks run Sunday to Saturday everywhere. A one-day timed event is a dot, a time and a name. All-day and multi-day events are solid bars, on one row across the week. Tentative events have a dashed outline. Conflicts keep the category color and add a red or amber triangle. A day too full to show everything ends in "+N more", which opens that day.

## Loading

A skeleton has the shape of the page it stands in for: the same title, the same number of panels, in the same places. Build it from `PageSkeleton` and the same grid classes as the page. When you change a page's layout, change its `loading.jsx` too. `e2e/skeletons.spec.mjs` compares the two.

## Motion

Color changes ease over 150ms. A button with `hover:brightness-*` needs `transition-all`, because `transition-colors` doesn't cover filters. Dialogs fade in and close at once. Everything respects reduced motion.
