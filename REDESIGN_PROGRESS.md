# Frontend UI/UX Redesign Progress — Triage Assistant Console

## 1. Project Overview & Scope
Complete frontend redesign into a world-class, premium healthcare operations and emergency triage console.
Strict frontend-only boundaries: no backend modifications, no changes to API contracts or triage logic, full functionality preserved.

- **Stack**: React 19, TypeScript, Vite, Tailwind CSS v4, Motion (motion/react), Radix UI, Lucide React.
- **Design Language**: Calm, authoritative, clinical-grade precision; high-density operational telemetry; WCAG 2.1 AA accessibility in both Light and Dark themes.

---

## 2. Status by Page & Route

| Route | Audience | Page / Purpose | Status | Key Enhancements |
|---|---|---|---|---|
| `/` | Public | Landing Page & System Showcase | In Progress | Modern hero with telemetry preview, interactive live triage visualization, clinical safeguard cards, benchmark comparisons. |
| `/signin` | Public | Sign-In & Role Selector | Pending | Premium split layout, frosted glass card, live presence status indicators, clear security notices. |
| `/console/dashboard` | Dispatcher, Researcher | Operations Dashboard | Pending | Real-time shift stats, interactive queue monitor, dispatch throughput graphs, quick actions. |
| `/console/calls` | Dispatcher, Researcher | Calls Queue & Management | Pending | High-density sortable data table, urgent hand-off alerts, priority filters, clean status badges. |
| `/console/calls/:callId` | Dispatcher | Call Details & Active Decision | Pending | Synchronized live audio wave, real-time streaming transcript with flag markers, suggestion inspection, auditable override modal. |
| `/console/calls/live` | Dispatcher | Live Call & Telephony Console | Pending | Audio health diagnostics, real-time noise metering, live audio bridge link, immediate decision trigger. |
| `/console/kb` | Dispatcher, Researcher | Protocol Knowledge Base | Pending | Categorized medical protocols, searchable rule sheets, India protocol draft review sandbox, verified citation viewer. |
| `/console/costs` | Researcher | Cost Matrix & Decision Boundary | Pending | Interactive 5x5 cost utility grid, under/over triage visual heatmap, real-time threshold slider with live expectation arithmetic. |
| `/console/evaluation` | Researcher | System Evaluation & Risk Curves | Pending | Multi-system benchmark comparison (B0–B3), interactive risk-coverage curve canvas, error & severe-miss drilldown drawer. |
| `/review` | Reviewer | Blinded Clinical Study | Pending | Distraction-free review card interface, step-by-step queue progress, keyboard shortcuts, blinded suggestion evaluator. |
| `/console/field` | Clinician, Researcher | Redacted Field Review | Pending | High-compliance redacted audit log, clinician review note authoring, agreement analysis, CSV export. |
| `/bridge` | Phone / Mobile | Audio Bridge Device Interface | Pending | Clean mobile-first audio streamer, live dBFS audio meter, connection health monitor. |

---

## 3. Modified Files Tracker
*Tracking changes made across components, styles, and routes:*
- *(Initial baseline inspection complete)*

---

## 4. Verification Checkpoint Log
- [x] Baseline unit tests passing (`vitest run`: 19 passed, 166 tests passed)
- [x] Baseline linter clean (`oxlint`: 0 errors)
- [x] Acceptance greps script passing (`node scripts/acceptance-greps.mjs`)
- [x] Production build passes (`tsc -b && vite build`)
- [ ] End-to-end interaction suite (`scripts/interact.mjs`)
- [ ] Axe-core accessibility across all routes (`scripts/a11y.mjs`)
- [ ] Visual screenshots refresh (`scripts/shoot.mjs`)

---

## 5. Next Steps
1. Verify baseline interact test execution.
2. Establish refined, cohesive design tokens, micro-interactions, elevation, typography, and layout components.
3. Redesign Core Navigation & Global Shell (`ConsoleTopBar`, `ConsoleLayout`, `IncomingCallBanner`, `IdleGuard`).
4. Redesign Public Facing Pages (`Landing.tsx`, `SignIn.tsx`).
5. Redesign Operational Dispatch Pages (`Dashboard.tsx`, `Calls.tsx`, `ActiveCall.tsx`, `Bridge.tsx`).
6. Redesign Clinical & Research Platforms (`KnowledgeBase.tsx`, `Costs.tsx`, `Evaluation.tsx`, `Review.tsx`, `Field.tsx`).
7. Execute full test suite and accessibility checks across both themes.
