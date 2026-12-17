# beUI overhaul plan

Second research pass, December 2026. The first pass ([UI_OVERHAUL_RESEARCH.md](UI_OVERHAUL_RESEARCH.md)) copied beUI *patterns* into hand-written CSS. This pass plans an install of the real beUI components, says which parts of the app each one replaces, and lists the parts that should stay as they are.

## 1. What beUI actually is

Checked against beui.dev's registry (`/r`), the per-component detail JSON (`/r/{slug}`) and the docs (`/r/{slug}.md`):

- **Copy-in source, not a package.** `npx shadcn@latest add @beui/<slug>` writes TypeScript files into the project (`components/motion/*`, `components/charts/*`, `lib/*`). No runtime `beui` dependency exists, so the code becomes ours to edit.
- **Stack requirements:** Tailwind CSS **v4**, `motion` (Framer Motion), `clsx` + `tailwind-merge` (`cn()`), and `lucide-react`. Some components also need `@floating-ui/dom` (tooltip, toast, status bar) or `@tanstack/react-virtual` (command palette, table).
- **Theme:** components read shadcn-style CSS variables (`--background`, `--foreground`, `--card`, `--border`, `--border-strong`, `--accent`, `--success`, `--warning`, `--danger`, `--glass-*`) plus easing tokens. They switch to dark mode with a `.dark` class.
- **Built in already:** reduced-motion handling, `labels` props for every string, keyboard models, focus traps, scroll lock. **Sounds are off by default.** Keep them off.
- **Catalog:** 61 motion components, 26 blocks, 17 charts, 20 agent UI pieces, plus casino, micro-interaction and sound sets. Most of it is decorative or meant for marketing pages, which `PRODUCT.md` rules out.

### Conflicts with this project

| Conflict | Resolution |
|---|---|
| Project is plain CSS + JSX, no Tailwind | Add Tailwind v4 through `@tailwindcss/vite`. Import **only** `tailwindcss/theme` and `tailwindcss/utilities`, never preflight, so the existing 700-line stylesheet keeps rendering unchanged. |
| beUI ships `.tsx` | Vite compiles TS with no extra setup. Keep beUI files as `.tsx` (simple to diff against upstream). The app's own files stay `.jsx`. Add a minimal `tsconfig.json` (`allowJs`, `jsx: react-jsx`, `paths: {"@/*": ["./src/*"]}`, `noEmit`) so the shadcn CLI can resolve aliases, plus a matching `@` alias in `vite.config.js`. |
| **Token name collisions:** this app already defines `--border`, `--border-strong`, `--accent` | They mean the same things (border color, stronger border, teal accent), so no clash. Map beUI's remaining tokens onto Velocity's (table below) instead of pasting `theme.css` as shipped. |
| beUI uses pills, `rounded-xl`, glass blur and soft shadows. `DESIGN.md` allows square 1px borders, radii up to 3px, no glass | Override Tailwind's radius scale in `@theme` (`--radius-sm`…`--radius-2xl` → 2–3px). Point every `--glass-*` token at solid panel colors. Pass `className` overrides where a component hard-codes a shadow. `rounded-full` stays only on status dots. |
| Fonts | beUI inherits `font-family`, so Inter and IBM Plex Mono carry over. Add `font-mono tabular-nums` where numbers render. |

### Theme bridge (`src/styles/beui-bridge.css`)

```css
@import "tailwindcss/theme" layer(theme);
@import "tailwindcss/utilities" layer(utilities);
@custom-variant dark (&:where(.dark, .dark *));

:root.dark {
  --background: var(--bg);          --foreground: var(--text);
  --card: var(--panel);              --muted-foreground: var(--text-3);
  --popover: var(--panel-raised);    --muted: var(--well);
  --primary: var(--teal);            --primary-foreground: var(--bg);
  --accent-fg: var(--bg);            --neon: var(--teal);
  --success: var(--green);           --warning: var(--amber);   --danger: var(--coral);
  --destructive: var(--coral);       --ring: var(--teal-line);  --input: var(--control-border);
  --glass-bg: var(--panel-raised);   --glass-border: var(--border);
  --glass-strong-bg: var(--panel-raised); --glass-thin-bg: var(--panel);
}
@theme inline {
  --radius-sm: 2px; --radius-md: 3px; --radius-lg: 3px; --radius-xl: 3px; --radius-2xl: 3px;
  --font-sans: Inter, system-ui, sans-serif; --font-mono: "IBM Plex Mono", ui-monospace, monospace;
  /* + the --color-* and --ease-* entries from beui.dev/theme.css */
}
```

`<html class="dark">` goes in `index.html`. Wrap `<App>` in `<MotionConfig reducedMotion="user">`, so motion follows the OS setting even in components that don't check it themselves.

## 2. Component map

**Adopt** = install the beUI component and delete the hand-written one. **Keep** = beUI has a related component but it would lose behaviour this app depends on.

### Adopt

| Priority | beUI component (slug) | Replaces / used in | What improves |
|---|---|---|---|
| P0 | **Command Palette** (`command-palette`) | `shared/CommandPalette.jsx` (84 lines) | Fuzzy search, `hint` key caps, Lucide icons, a **Recent** list (`recent="velocity-recent"`), and virtualized results. That makes room for a new command per track ("Open *track name*", "Pause *track name*"), so it can jump to any release. |
| P0 | **Dock** + **Tooltip** (`dock`, `tooltip`) | `TopBar` action dock with its hand-measured highlight pill | Deletes the `getBoundingClientRect` highlight code. Tooltip with `asLabel` shows each action's label and shortcut on hover **and** keyboard focus. |
| P0 | **Animated Toast Stack** (`animated-toast-stack`) | `shared/Toast.jsx` | Toast tones map to beUI statuses (`down`→error, `hit`→success, else info), keeping the 9s/5s timing. Countdowns pause on hover, swipe dismisses, Alt+T reaches the stack from the keyboard, and the close button is always present. A "Refreshing" promise toast would need `pollNow` to resolve when the worker reports back; today it is fire-and-forget. |
| P0 | **Number Ticker** (`number-ticker`) | `shared/NumberTicker.jsx` **and** `shared/AnimatedCount.jsx` (two counters doing one job) | One rolling counter for row counts, detail headline and the top-bar total. Use `locale`, `startOnView={false}`, and a duration that keeps to the brief's 1200ms. |
| P1 | **Dropdown Menu** (`dropdown-menu`) | 7-item track menu in `VideoTile` (about 40 lines of manual focus and arrow-key code) and the detail-view "More" menu, which **has no keyboard support today** | Typeahead, submenus, a `destructive` tone for Remove, and correct focus return. The detail menu becomes accessible without extra work. |
| P1 | **Animated Badge** (`animated-badge`) | Poll-state dot + text, `ProbabilityBadge.jsx` | Poll status: `loading` while fetching, `neutral` idle, `warning` paused, `danger` error. The icon *and* the text change, which meets the "never hue alone" rule. Probability: ≥70% success, 40–70% warning, <40% danger. |
| P1 | **Sparkline** (`sparkline`) | `VideoTile/MiniSparkline.jsx`, plus new sparklines in the four detail stat cards | `showDelta` adds a change badge. In detail cards set `interactive` (hover/arrow readout of individual samples). Rows stay non-interactive to keep one tab stop per row. |
| P1 | **Collapsible** (`collapsible`) | Row expansion (`expanded-signal`), detail sidebar sections (Notes, Log, Track settings) | Smooth height animation without measuring by hand, plus correct `aria-expanded` and region wiring. |
| P1 | **Select** (`select`) | Dashboard's native "Sort by" `<select>` | Matches the rest of the controls and keeps listbox keyboard behaviour. |
| P1 | **Alert** (`alert`) | "API key missing" / "Polling paused" system banners | Consistent status styling with an action slot ("Open settings", "Resume") and an animated swap when the state changes. |
| P2 | **Drawer** (`drawer`, right side) | `SettingsPanel` and `Watchlist` overlays (now on `useModalBehavior`) | Built-in focus trap, scroll lock, Escape and swipe-to-close on touch. `useModalBehavior.js` can go once Detail stops using it. |
| P2 | **Center Morph Modal** (`center-morph-modal`) | `AddVideoModal`, `shared/Ask.jsx` confirm/prompt | One dialog primitive for both. Set `dismissible={false}` on destructive confirms so a stray backdrop click can't cancel or accept by accident. |
| P2 | **Tabs** (`tabs`, `segment` variant) | Watchlist Active/Archived; new Settings sections (Polling · Data · Sync · Keyboard); chart mode Views/Velocity/Both | Real tablist semantics with roving focus. Settings stops being one long scrolling panel. |
| P2 | **Switch** (`switch`) | Chart "Projections" toggle, Settings "Pause polling", Dashboard density toggle | Independent on/off controls stop looking like segmented tabs. |
| P2 | **Input** (`input`) | Add Video URL field, Settings API key / worker URL / token, milestone fields | A stable error row (no layout jump), error shake, success state, and icon slots for show/hide on secrets. |
| P2 | **Status Bar** chart (`status-bar`) — **new feature** | New "Sampling coverage" strip above the heat grid in Detail | One segment per hour: *on schedule* / *sparse* / *gap* / *batch flush* (from `detectBatchFlush`). This puts the "show the evidence" principle on screen: you can see whether a velocity figure rests on clean data. Data comes from existing datapoints; nothing new is stored. |
| P2 | **Line Chart** (`line-chart`) | `CompareView` (currently Recharts) | Comparison fits its model: several series on a shared x-axis, legend toggles (`hiddenSeries`), crosshair inspector, built-in data table for screen readers. Align series to "hours since tracking began" (categories `h0…hN`) so releases of different ages line up. |
| P3 | **Table** (`table`) | Session log popup (`SessionLog` expanded dialog, capped at 500 rows today) | Virtualized, so the 500-row cap goes away and every observation becomes viewable. Sortable by Δ or v/min, which surfaces spikes. The sidebar keeps its small table. |
| P3 | **Loader** (`loader`, `dots` or `bars`) | `Suspense` fallback "Loading…", Add Video metadata fetch | A small, consistent busy indicator with a `role="status"` label. |
| P3 (mobile only) | **Swipeable List** (`swipeable-list`) | Track rows below 640px | Swipe left for Pause/Archive, the actions you reach for on a phone. Optional. Desktop keeps the dropdown. |

### Keep (do not replace)

| Current component | beUI candidate | Why it stays |
|---|---|---|
| `VelocityChart` (Recharts `ComposedChart`) | Line Chart | beUI's LineChart has **one value axis, a categorical x-axis, no reference lines/areas, no zoom**. This chart depends on dual axes (views + v/min), a numeric time axis, projection confidence bands, milestone and deadline lines, note markers, batch-flush dots and drag-to-zoom. Restyle it with the bridge tokens and keep it. |
| `HeatmapGrid` (date × 24 hours) | Heat Calendar | HeatCalendar is fixed at **7 weekday rows × N weeks** with 0–1 intensities. It cannot show hour-of-day buckets. Keep the grid and copy only its legend styling and tooltip surface. |
| Dashboard track list | Table | Rows hold a ticker, sparkline, menu and milestone bar at varying heights. beUI's Table needs a **fixed `rowHeight`** and is built for 10k+ rows. A watchlist of dozens doesn't need virtualization. |

### Rejected

Shader Background, Tilt Card, Marquee, Morphing Modal (bottom-sheet look), Theme Toggle (needs `next-themes`, and the app is dark-only), Bouncy Accordion, Dynamic Island, the casino, agent and sound sets, and the decorative text animations. Each conflicts with the PRODUCT.md anti-references: decoration, glass, marketing feel.

## 3. Dependencies and bundle cost

New runtime packages: `motion`, `clsx`, `tailwind-merge`, `lucide-react`, `@floating-ui/dom`, `@tanstack/react-virtual`.
New dev packages: `tailwindcss@4`, `@tailwindcss/vite`, `typescript` (only so the CLI can resolve aliases; no type-checking step).

`motion` is the largest addition, roughly 35–45 kB gzipped once tree-shaken with `LazyMotion`. Lucide is tree-shaken per icon. Recharts stays for VelocityChart, so no chart weight goes away. Detail, Watchlist and Compare are already lazy-loaded, which keeps Line Chart, Table and Status Bar out of the first screen's bundle.

Each registry item also writes shared helpers into `src/lib/` (`utils.ts`, `ease.ts`, `i18n.tsx`, `layers.ts`, focus-trap and dismiss hooks). The CLI de-duplicates them across components. Do **not** keep the `components/previews/**` demo files the detail JSON lists.

## 4. Execution order

Each phase ends with a working app, passing tests (19/19 today) and a 375px + reduced-motion check.

0. **Baseline.** Commit the current uncommitted first-pass work (17 modified files and 3 new ones) so the beUI migration diffs cleanly against it.
1. **Foundation.** Tailwind v4 without preflight, `tsconfig.json` + `@` alias, `components.json`, theme bridge, `class="dark"`, `MotionConfig`. Visual check: nothing should change yet.
2. **Shell.** Command Palette (+ per-track commands), Dock + Tooltip, Toast Stack, Alert banners. Delete `CommandPalette.jsx`, `Toast.jsx`.
3. **Dashboard rows.** Dropdown Menu, Animated Badge, Sparkline, Number Ticker, Collapsible, Select, Switch (density). Delete `NumberTicker.jsx`, `AnimatedCount.jsx`, `MiniSparkline.jsx`, `ProbabilityBadge.jsx`.
4. **Overlays.** Drawer (Settings, Watchlist), Center Morph Modal (Add Video, Ask), Tabs, Input, Switch inside them.
5. **Detail.** Stat-card sparklines, chart controls as Tabs + Switch, the new Status Bar coverage strip, Collapsible sidebar sections, Table in the log popup. VelocityChart and HeatmapGrid stay, restyled.
6. **Compare.** Rebuild on Line Chart with hour-aligned series.
7. **Cleanup.** Remove the CSS now dead (dock, menu, toast, palette, segmented and modal rules). Remove `useModalBehavior` once unused. Update `DESIGN.md` for Tailwind + beUI. Do a final keyboard, 375px and reduced-motion pass.

## 5. Guardrails

- IndexedDB schema, poller worker, Cloudflare sync, velocity/probability math and import/export are not touched. This is presentation only.
- Every beUI string goes through `labels` where the default doesn't match the app's analytical tone.
- No sounds, no glass, no radius above 3px, one teal accent.
- If a component's motion feels ornamental on a dense dashboard, shorten or remove it in our copy of the source. That is why beUI ships as source.
