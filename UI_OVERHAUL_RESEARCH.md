# UI overhaul research

## Direction

Treat Velocity Desk as a compact monitoring workstation. Keep its local-first data model, evidence-forward analytics, and dark operational visual language. Use beUI as a source of interaction patterns and composable chart ideas; adapt those patterns to the existing React/CSS stack instead of importing the whole catalog. beUI documents its components as copyable React source and its animated component catalog is built around Motion and Tailwind, so a wholesale install would add dependencies and a second styling system without improving the product by itself.

The current code already has useful beUI-inspired pieces: a quick-action dock, rolling home-page view count, keyboard-inspectable velocity chart, and an hourly heat grid. The next pass should improve consistency, control discovery, accessibility, and recovery behavior around those core pieces.

## Implemented in the first overhaul pass

- Replaced the glass-like palette with flat OKLCH surface and status tokens, teal interaction states, compact radii, and Inter/IBM Plex typography.
- Added a Ctrl/Cmd+K command palette with search, grouped actions, arrow-key navigation, Enter to run, Escape to close, and available-action filtering.
- Added dashboard sort modes and compact/comfortable density. Both preferences stay in local browser storage.
- Added shared focus containment, Escape handling, body scroll locking, and focus restoration for the main modal surfaces and detail view.
- Added named Watchlist tabs with arrow-key navigation, clearer compare empty states and series labels, and explicit local-time/no-sample information in the hourly grid.
- Added accessible toggle state to chart display controls, keyboard-operable track menus, direct focus into the milestone form, and a clearer empty dashboard state.

The implementation preserves the existing IndexedDB records, polling and analysis logic. The remaining roadmap below is a follow-on refinement list, especially around settings section navigation and fuller dashboard-scale behavior.

## What the source audit found

- The written design brief calls for compact spacing, square 1px rules, minimal radii, one teal interaction accent, visible focus, reduced motion, and layouts from 375px up. The current stylesheet instead uses a radial page background, translucent/blurred surfaces, 9–14px control/panel radii, and amber as the main interaction accent. This is the biggest system-level mismatch.
- The dashboard puts 300px of fixed width into every track row’s view-count column, then adds fixed 200px and 48px columns. The mobile stylesheet needs to preserve the key metrics deliberately rather than rely on shrinking the same grid.
- Keyboard shortcuts exist, but are listed only in Settings and do not show contextual discoverability in the main shell. The command palette is a strong fit for this workflow.
- Settings, Add Video, Watchlist, Compare, and the detail screen are overlays/pseudo-dialogs with inconsistent semantics and focus behavior. Video detail declares a modal dialog; the other overlays primarily depend on CSS and backdrop clicks.
- Several segmented controls have visual active state but no shared tab semantics or keyboard model. Where they only change a setting, `aria-pressed` buttons are appropriate; where they switch content, use real tabs with linked tab panels and arrow-key navigation.
- The existing heatmap correctly supports arrow-key cell inspection and pinned readout, but the time zone, sample coverage, and empty cells need to be explicit. A sparse hour with no observation must not look equivalent to a measured zero-velocity hour.
- The Recharts velocity view already supports dual measures, projection bands, milestones, note markers, range zoom, and chart keyboard inspection. Replacing it with beUI’s line chart would lose domain-specific behavior and add a large source/dependency surface.

## Ranked component and pattern map

| Priority | Area | beUI pattern to borrow | Project-specific change | Reason |
|---|---|---|---|---|
| P0 | Design tokens and layout | Motion patterns guide: short, local content swaps; reduced-motion state | Reconcile `DESIGN.md` and `index.css`; remove the glow/blur language, bring radii and spacing back to the brief, standardize state/focus tokens, then update components against those tokens | The broadest visual inconsistency affects every screen; fixing tokens first prevents per-component polish from drifting |
| P0 | Global action discovery | [Command Palette](https://beui.dev/components/blocks/command-palette) | Add a Ctrl/Cmd+K searchable action list for Track, Refresh, Watchlist, Compare, Settings, Pause/Resume, and navigation. Keep shortcuts as aliases. Implement focus return, Escape, arrow selection, and no-match state in native React/CSS | A monitoring tool has frequent actions and existing shortcuts; a searchable palette exposes them without adding permanent header clutter |
| P0 | Dialogs and menus | beUI dropdown/dialog keyboard and focus patterns | Establish one overlay primitive: labelled dialog, initial focus, focus containment, Escape close, focus restoration, and scroll lock. Use it for Add Video, Settings, Watchlist, Compare, confirmations and detail mode; give destructive actions explicit recovery language | Existing overlays share repeated behavior but only part of it is encoded consistently |
| P1 | Dashboard | beUI Table’s sortable, sticky-header, large-list ideas | Offer compact table/list density, explicit sort controls (ETA, velocity, views, recent change), stable ordering, status text, and a deliberate mobile row layout. Keep the sparkline and primary view count; move secondary figures into expansion on narrow screens | This is the most-used surface and has fixed desktop columns that compete for space at smaller widths |
| P1 | Track actions | beUI Animated Collapsible and Action Bar | Keep the current expansion but make the disclosure state explicit and ensure the detail/actions are keyboard reachable. Consider a labelled inline action strip instead of burying common pause/compare/archive actions in a seven-row menu | Repeated monitoring benefits from lower interaction cost; use no spring travel for routine toggles |
| P1 | Compare and detail analytics | beUI line-chart inspection model | Retain Recharts and the domain math. Add selectable comparison metric (views gained / velocity), aligned time windows, series labels, and empty/insufficient-history explanations. Continue keyboard chart inspection and expose a concise textual summary/table for the active point | The beUI chart supplies useful inspection and legend patterns, while this app’s chart carries projections and research annotations that should stay |
| P1 | Hourly velocity pattern | beUI Heat Calendar’s keyboard pinning, tooltip, and intensity legend | Preserve the date × hour matrix because it matches hourly velocity. Add explicit local-time label, per-cell sample count in pinned readout, a separate “no samples” state, a non-color intensity cue, and a date-range control if history grows long | Heat Calendar is a useful interaction reference but models week × weekday activity, not 24-hour velocity buckets |
| P2 | Watchlist and history | beUI Tabs’ semantic tablist/indicator behavior | Make Active/Archived true tabs with counts and arrow-key navigation; add sort by added date/title/status and preserve search when switching lists | The current controls switch views, but are ordinary buttons with only styling indicating selection |
| P2 | Feedback and polling | beUI Animated Alert/Toast Stack | Keep concise, text-backed status; group poll errors by track and give retry/pause actions. Keep swipe-to-dismiss optional and preserve timeout plus manual dismissal | Failures should be recoverable without turning a dense dashboard into a stream of decorative notifications |
| P2 | Settings and data ownership | beUI collapsible sections and clear status badges | Group settings into Polling, Local Data, and Appearance/Keyboard sections; show persistence and connection state next to the control; keep export/import and clear-data confirmation prominent | Settings include unrelated concerns in one long scrolling panel, though each control already has a strong explanation |

## BeUI references and fit

- [Command Palette](https://beui.dev/components/blocks/command-palette): searchable, grouped actions with keyboard navigation. High fit for existing `A/R/W/S/P` shortcuts and hidden actions. Copy the interaction contract, not its glass styling or Motion dependency.
- [Tabs](https://beui.dev/components/motion/tabs) and [Tabs guide](https://beui.dev/blog/react-tabs-component): controlled values, segment/pill variants, linked roles, arrow-key navigation, overflow handling, and reduced-motion behavior. Apply to Watchlist and actual view selectors; use `aria-pressed` for independent toggles like Projections.
- [Line Chart](https://beui.dev/charts/line-chart): active-point state, series toggles, responsive tooltip placement, and inspection/readout ideas. Keep Recharts in this app because its chart already expresses projections, milestone thresholds, notes, batch markers, and drag zoom.
- [Heat Calendar](https://beui.dev/charts/heat-calendar): keyboard-accessible cells, pinned selection, intensity legend, and range summaries. Keep the app’s hour-by-date grid instead of reshaping data into the calendar’s week/day format.
- [Table](https://beui.dev/components/motion/table): sortable and sticky-header table patterns for large datasets. Use only if track lists grow enough to justify row sorting/selection; avoid virtualizing the normal dashboard before real scale requires it.
- [Motion patterns](https://beui.dev/docs/motion-patterns): small transitions clarify local state, and reduced motion should remove travel while preserving state feedback. This matches the project brief better than the catalog’s ornamental effects.
- [beUI overview](https://beui.dev/about): components are source-oriented, support keyboard/screen-reader use and reduced motion. This supports selective adaptation and local ownership of the code.

## Suggested execution sequence

1. Lock the design tokens and responsive layout rules, including matching the written design brief to the actual palette and elevation model.
2. Build a small local interaction foundation: icon button, segmented control, dialog shell, menu, status badge, and command palette. Reuse it across existing workflows rather than adding a second component library.
3. Rework the dashboard density and small-screen layout; add sorting only for meaningful analyst questions.
4. Standardize semantics and recovery paths in Watchlist, Settings, Add Video, Compare, and track actions.
5. Refine chart and heatmap data communication, retaining Recharts and the current matrix where they are already the better fit.
6. Sweep keyboard behavior, focus visibility, empty/loading/error states, 375px layout, and reduced motion across the full app.

## Scope guardrails

- Do not add Motion, Tailwind, or an entire beUI component tree solely to reproduce previews. The current app uses React 18, plain CSS, and Recharts; adapted source keeps the bundle and styling model coherent.
- Do not make every section into a card or round every surface. Data should remain compact and aligned.
- Do not make animation the main overhaul. Clear state, readable evidence, and predictable action paths are the primary value.
- Keep all local persistence, export/import, polling, velocity calculations, and milestone/projection logic intact while changing presentation and interaction.
