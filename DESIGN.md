# Design system — Triage Assistant

The product should feel like a well-funded, calm, serious tool: precise, quiet, fast. Information
first, decoration last. This file is the contract; `src/styles/tokens.css` and `src/lib/motion.ts` are
the implementation, and nothing in the codebase should invent values outside them.

---

## 1. Colour

Two themes, same structure. Dark is not an inversion — surfaces are lifted off `--bg` deliberately.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg` | `#FAFAF9` | `#0B0C0E` | Page background |
| `--surface` | `#FFFFFF` | `#121316` | Cards, tables, popovers |
| `--surface-2` | `#F4F4F2` | `#181A1E` | Inset areas, hover, track fills |
| `--border` | `#E7E7E4` | `#24262B` | 1px hairlines, the only divider |
| `--border-strong` | `#D6D6D1` | `#33363D` | Hover borders, chart guides |
| `--text` | `#111113` | `#EDEDEF` | Primary text |
| `--text-soft` | `#5B5B63` | `#9A9BA3` | Secondary text, 4.6:1+ |
| `--text-faint` | `#6B6B74` | `#8A8B93` | Tertiary text; AA on all three surfaces |
| `--accent` | `#2457F5` | `#5B82FF` | The one accent |
| `--accent-hover` | `#1C46D0` | `#7B9BFF` | Accent hover |
| `--danger` | `#C62318` | `#FF7A70` | Level D/E, live, destructive, under-triage |
| `--warn` | `#A5410A` | `#F0A95A` | Level C, escalated, hand-off, citation failed, over-triage |
| `--ok` | `#067647` | `#5FD39A` | Confirmed, verified, signed rule |

Rules:

* **One accent.** It marks action, selection, focus and the assistant's own voice. It is never used to
  decorate.
* **Status colours are reserved for status.** Levels A–E, live, escalated, ended, verified, failed.
  Nothing else is allowed to be red, amber or green. Levels A and B stay neutral: a routine call is not
  good news, it is just not urgent.
* **Status tint** = 8% of the status colour over the surface, with a 1px border at 20%. Implemented
  with `color-mix` so the tint follows the token instead of being a second hard-coded colour.
* **Never colour alone.** Every status pairs a colour with an icon and a word: `↗ E Immediate`,
  `● Live`, `! Escalated`, `✓ Citation verified`, `B0` `B1` `B2` `B3` in mono.
* Contrast targets WCAG AA at 11px. `--text-faint` was darkened from the original brief
  (`#8A8A92` / `#74757D`) because it failed AA on tinted surfaces; the axe run is now clean.

## 2. Type

Geist Sans for UI, Geist Mono for IDs, times, codes and numbers in tables.
Self-hosted through `@fontsource` (Latin subset, woff2, `font-display: swap`). Weights: **400 and 600
only**, two per screen.

| Role | Size / line-height | Tracking | Weight |
| --- | --- | --- | --- |
| H1 | 32 / 38 | −2% | 600 |
| H2 | 22 / 28 | −1.1% | 600 |
| H3 | 16 / 24 | −1.1% | 600 |
| Body | 14 / 22 | 0 | 400 |
| Small | 12 / 16 | 0 | 400 |
| Label | 11 / 16 | +6%, uppercase | 600 |

* Tabular numerals (`.tnum`, `[data-num]`) on every number: stats, IDs, timers, durations, chart axes.
* Prose is capped at 60–70 characters (`max-w-[60ch]`–`[64ch]`). UI labels stay short.
* Mono is used for identity and time, never for prose.

## 3. Space, shape, elevation

* 4px base grid. Section gaps are multiples of 8. Card padding 20px, table rows 52px, top bar 56px.
* **Two radii, on purpose:** `--r-card: 10px` for cards, inputs, buttons and dialogs; `--r-pill: 999px`
  for status pills, filters and keycaps' containers only.
* Borders are 1px. Elevation is surface + border. Popovers, dropdowns, toasts and dialogs get exactly
  one shadow: `0 8px 30px rgba(0,0,0,.08)` (`.45` in dark). No glow, no bevel, no coloured shadow.
* Layout: 12-column grid; 1440px max in the console. The active call splits
  8/4 at `xl` and stacks below.

## 4. Motion

Defined once, consumed everywhere.

| Token | Value | Use |
| --- | --- | --- |
| `--dur-fast` | 120ms | hover, press, focus |
| `--dur-base` | 200ms | menus, toggles, tabs, chips |
| `--dur-slow` | 320ms | page/panel transitions, dialogs |
| `--ease-out` | `cubic-bezier(.22,1,.36,1)` | entrances |
| `--ease-in-out` | `cubic-bezier(.65,0,.35,1)` | movement between states |

Only `opacity`, `transform` and (through layout animation) `height` are animated. Nothing runs longer
than 400ms.

| Behaviour | Implementation |
| --- | --- |
| Route change | fade out 120ms, then fade in and rise 8px over 280ms (`PageTransition`) |
| Rows and transcript lines | enter with a short fade and rise; table rows reflow with `layout` |
| Suggestion card | height and confidence tween 300ms; a changed card gets a one-time accent border that fades |
| Buttons | press scale 0.98; loading spinner keeps the label box |
| Dialogs, popovers, toasts | scale from 0.97 and fade, 200ms; toasts auto-dismiss at 3.5s |
| Theme switch | 200ms colour transition; theme is set before first paint |

**Reduced motion.** `prefers-reduced-motion: reduce` zeroes the duration tokens at the root, and every
JS animation checks `useReducedMotion()`: movement becomes opacity-only, shimmer and the breathing dot
stop, Nothing is left spinning.

## 4b. Levels, systems and cost

The domain model follows the project plan, and three primitives carry it:

| Primitive | Shape | Notes |
| --- | --- | --- |
| `LevelPill` | `↗ E Immediate` · `D Emergency` · `C Urgent` · `B Standard` · `A Routine` | 22px tall, icon + mono letter + word, tinted border. **E is the most urgent.** D/E danger, C warn, A/B neutral. Words and tones come from `src/lib/levels.ts`. Never colour alone. |
| `LevelTag` | 20px square mono letter | Dense tables (comparison, review export, cost matrix headers). |
| `SystemBadge` | `B0` `B1` `B2` `B3` in mono | B3 alone gets the accent tint, because it is the system under study. |

**Systems.** `SystemBadge` marks which of B0 to B3 produced a result. Only B3 reaches the dispatcher
screen; the research pages compare all four.

**Costs.** The matrix is an editable grid of number inputs; under-triage cells (predicted below true,
the lower-left triangle) are shaded, over-triage cells are plain, and the diagonal is greyed. The threshold is a slider with the resulting verdict shown
as `answers` or `hands off` against a worked example, so the rule is legible without reading the plan.

**Empty states.** Results that do not exist yet are never faked. The Evaluation screen shows a metric
table with `—` and an `n/a` marker where a metric cannot apply to that system (citation validity for
B0/B1), and a short note where a panel has no data yet.

## 5. Component states

Every interactive component implements the same six states.

| State | Treatment |
| --- | --- |
| Default | 1px `--border`, `--surface` fill, `--text` label |
| Hover | `--surface-2` fill and/or `--border-strong`; 120ms |
| Focus-visible | 2px `--accent` outline, 2px offset, on every focusable element including table rows |
| Active | scale 0.98 (buttons) or `--accent-tint` fill (options, rows) |
| Disabled | 50% opacity, `pointer-events: none`; disabled options keep a tooltip explaining why |
| Loading | spinner + `aria-busy`, label box preserved |

Specific notes:

* **Level pills** carry the level, a word and a directional icon (`↗` E immediate, `⌃` D emergency,
  `⌄` C urgent, `●` B standard, `↘` A routine) so the meaning survives greyscale.
* **Status pills** are the only place `border-radius: 999px` meets a status colour, and they always
  include an icon and a word.
* **Tabs** (filter chips) use one sliding 2px underline driven by measured offsets, not per-item borders.
* **Table**: sticky header, 52px rows, 120ms hover tint, live rows get a 2px accent left bar.
* **Empty / error states** are written, not defaulted: one sentence and one action.
* **Notice**: the simulation notice appears once per screen, as the footer. The per-rule
  "Not clinically validated" tag stays on rules without a reviewer.

## 5b. Shell, cards and pages

| Piece | Rule |
|---|---|
| Top bar | Centred pill nav; the active pill slides between items (`layoutId`, no motion under reduced motion). Avatar-initials user menu on the right. Below `md` the links move into a Menu button. Links follow the role. |
| `CardHeader` | Icon, title, optional subtitle and aside, bottom border, `py-2.5`. Used on every card in the console. |
| Accent card | `ACCENT_CARD` (accent-tinted border and ring) marks the two cards a dispatcher acts on: Suggestion and Decision. Nothing else gets it. |
| Call bar | Sticky under the top bar: breadcrumb, call ID and complaint, status pill, timer, End call. |
| Active call | Transcript left, Suggestion and Decision cards stacked right. Level, response, confidence, rule, citation and the Dispatch button fit at 1280×720 without scrolling. Single column below 1024 (the Decision card is not sticky). |
| Calls queue | Tabs with count badges (`aria-pressed` buttons in a group named Filter calls); hand-off rows carry a warn accent. |
| Skeleton | Shimmer from `--skeleton-a` and `--skeleton-b`; flat under reduced motion. |
| Landing | `/` is a public page with a short hero and the evaluation comparison. It names the systems only in comparison text. |
| Sign-in | Split layout: form on one side, product panel on the other. Role is a native select. |
| Dashboard | Role home: stat cards and shortcuts, no system names for dispatchers or reviewers. |

## 6. Accessibility

* WCAG 2.1 AA in both themes; checked with axe in Phase 8.
* Full keyboard use: tabs arrow keys, dispatch confirmation and override reason are reachable by keyboard.
* Landmarks (`header`, `main`, `nav`, `footer`), one `h1` per screen, ordered headings, `sr-only`
  captions on tables, `sr-only` labels on icon-only controls.
* Live transcript is a polite log region; toasts are announced through a polite live region.
* Reduced motion respected everywhere; the console is usable at 200% zoom without horizontal scroll.

## 7. What we deliberately do not do

No gradient *text*, no aurora or glow orbs, no glassmorphism except the one sticky top bar, no centred
hero, no icon-circle card grid, no emoji, no sparkle-robot illustrations, no stock photography, no fake
metrics or logos or testimonials, no lorem ipsum, no bouncy or elastic motion, no more than one accent
colour, no more than two radii, no shadow heavier than a hairline plus a faint 2px.
