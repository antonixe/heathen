# Design System

## Overview

Restrained, dark, terminal-native product UI for prolonged analytical work. The interface favors aligned numeric columns, thin rules, compact controls, and one electric teal interaction accent.

## Color

Use only OKLCH tokens from `src/index.css`. Near-black blue-cast backgrounds create three restrained elevation levels (`--surface-2`, `--panel-raised`, `--well`). Teal is the one interaction accent: the main action, the selected option and the focus ring. Brand, headline figures and progress bars stay neutral. Lilac (`--series-views`) draws the views series, green is velocity and upward trend, coral is downward trend and errors, citron (`--warn`) is warning, and blue (`--batch`) marks batch flushes. No warm ambers. Each hue has `-tint` (14%) and `-line` (34%) mixes for fills and borders. Backdrops use `--scrim`. Never rely on hue alone: every status also has text, a count, or a shape.

## Typography

IBM Plex Sans is used for labels, titles, controls, and prose; IBM Plex Mono for counts, velocities, timestamps, IDs, quota and tabular values. One engineered family in two widths keeps labels and figures in proportion, like the lettering on an instrument panel. Both are self-hosted through @fontsource. Nothing people read is under 12px; body is 14px. Labels and headings are sentence case at normal tracking: no small uppercase eyebrows, and no middot-joined metadata. Data remains compact; headings use weight and spacing rather than display scale.

## Layout

A persistent top bar sits over the tracked-release list. Detail mode is a full-screen page with a 40/60 sidebar and chart split that collapses to one column below desktop widths. Everything works at 375px with no sideways scroll, and every control is at least 44px tall under a coarse pointer (`pointer-coarse:`). Spacing follows a 4px base scale (`--s1` to `--s8`).

## Components

Data surfaces use square 1px borders and radii no larger than 3px. No shadows, blur, gradients, or glass: the border carries the edge. Lines appear where they do a job (tables, the release list, form fields); elsewhere space separates groups. Buttons and form controls share consistent hover, focus, active, disabled, loading, and error states. Status uses a dot or compact badge plus text. Tables have no rounded containers.

Interactive pieces come from beUI (https://beui.dev): dock, menus, selects, tabs, switch, inputs, drawers, the centre modal, toasts, the command palette, collapsibles, the table, and the sparkline, line chart, and status bar charts. The detail page's velocity chart stays on Recharts, because it needs two value axes, a time axis, zoom, projection bands, and reference lines that beUI's line chart does not offer.

## Implementation

- **Tailwind v4 without preflight.** Layer order is `theme, base, app, beui, components, utilities`. The app's own CSS lives in the `app` layer, so beUI's utilities win over it.
- **beUI is copied in, not installed.** Components live in `src/components/motion` and `src/components/charts` and are added with the shadcn CLI (`npx shadcn@latest add @beui/<name>`). The CLI rewrites `src/styles/beui-bridge.css` and `src/lib/utils.ts`: back both up first and restore them afterwards, and decline overwriting files that carry `Velocity:` comments.
- **Patch beUI to the rules above, and mark each patch.** Large radii, shadows, pill shapes, and light-theme colours are changed in the copied source with a `Velocity:` comment saying why, so a reinstall shows what to reapply.
- **Isolation.** Every element built through `cn()` gets the `beui` class. `beui-bridge.css` resets those elements with `@scope (.beui) to (.app-scope)`, so app CSS never leaks into beUI and preflight is never needed. App markup placed inside a beUI shell is wrapped in an `.app-scope` element to get app CSS back; beUI controls inside that start a fresh reset. Every reset selector stays inside `:where()` so it has zero specificity. Content passed into beUI parts without an `.app-scope` wrapper is styled with Tailwind utilities.
- **Bridge tokens.** `beui-bridge.css` maps beUI's theme variables (`--background`, `--primary`, `--border` and so on) onto the Velocity tokens. Change colours there, not in beUI files.
- **Keyboard layers.** `src/lib/layers.ts` tracks open beUI menus, selects, popovers, and modals. The app's shortcuts and the detail page's focus trap defer Escape and Tab to the topmost open layer, so one Escape closes one layer.
- **Overlays stay mounted.** Drawers and modals take an `open` prop and stay mounted so they can animate out. Their body components mount on each open, so forms reset. Heavy surfaces (detail, watchlist, compare, command palette) are lazy-loaded on first use.

## Motion

Only state transitions move, and nothing loops: status dots are static. count updates, overlay entry and exit, tab indicators, list reordering, and trend-colour changes. Motion uses the `motion` library with short eased timings (150 to 280ms) and springs for indicators and chart inspectors. Reduced-motion mode makes position and size changes immediate and keeps only opacity fades.
