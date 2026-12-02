import * as React from 'react'
import { motion, useReducedMotion } from 'motion/react'
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  FileCheck2,
  Lock,
  Moon,
  Radio,
  ShieldCheck,
  Sun,
  Activity,
} from 'lucide-react'
import { DispatchScene } from '../components/landing/DispatchScene'
import { Link } from 'react-router-dom'
import { Mark, SimNotice } from '../components/ui/Logo'
import { Reveal } from '../components/ui/Primitives'
import { LevelPill, ReasonPill, VerifiedMark } from '../components/ui/Pills'
import { cn } from '../lib/cn'
import { EASE_OUT } from '../lib/motion'

export default function Landing() {
  React.useEffect(() => {
    document.title = 'Triage Assistant — Intelligent Clinical Triage & Emergency Operations'
  }, [])

  return (
    <div className="min-h-screen bg-bg text-text selection:bg-[color-mix(in_srgb,var(--accent)_22%,transparent)]">
      <TopBar />
      <main id="main">
        <Hero />
        <TelemetryBanner />
        <HowItWorks />
        <Safety />
        <Evaluation />
      </main>
      <Footer />
    </div>
  )
}

/* ==================================================================== */

function TopBar() {
  const [dark, setDark] = React.useState(() => document.documentElement.classList.contains('dark'))
  const toggle = () => {
    const next = !dark
    setDark(next)
    document.documentElement.classList.toggle('dark', next)
    document.documentElement.classList.toggle('light', !next)
    document.documentElement.style.colorScheme = next ? 'dark' : 'light'
    localStorage.setItem('ta-theme', next ? 'dark' : 'light')
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-[12px]">
      <div className="relative mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between px-5">
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            <Mark className="text-text" />
            <span className="whitespace-nowrap text-[14px] font-semibold tracking-[-0.015em] text-text">
              Triage<span className="hidden sm:inline"> Assistant</span>
            </span>
          </Link>
          <span className="hidden items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-soft md:inline-flex">
            <span className="size-1.5 rounded-full bg-emerald-500" />
            Research Console
          </span>
        </div>

        <nav
          aria-label="Sections"
          className="pointer-events-auto hidden items-center gap-1 rounded-full border border-border bg-surface-2/80 p-0.5 md:flex"
        >
          {[
            { href: '#how-it-works', label: 'How it works' },
            { href: '#safety', label: 'Clinical safeguards' },
            { href: '#evaluation', label: 'Benchmark evaluation' },
          ].map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-full px-3 py-1 text-[13px] font-medium text-soft transition-colors duration-[var(--dur-fast)] hover:text-text hover:bg-surface"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <nav aria-label="Mobile sections" className="flex items-center gap-1 md:hidden">
            {[
              { href: '#how-it-works', label: 'Workflow' },
              { href: '#safety', label: 'Safeguards' },
              { href: '#evaluation', label: 'Benchmark' },
            ].map((l) => (
              <a
                key={l.href}
                href={l.href}
                className="rounded-full px-2 py-1 text-[12px] text-soft transition-colors hover:text-text"
              >
                {l.label}
              </a>
            ))}
          </nav>

          <button
            onClick={toggle}
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="grid size-8 place-items-center rounded-[8px] border border-border bg-surface text-soft shadow-[var(--shadow-hair)] transition-colors duration-[var(--dur-fast)] hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            {dark ? <Sun aria-hidden className="size-4" strokeWidth={1.5} /> : <Moon aria-hidden className="size-4" strokeWidth={1.5} />}
          </button>

          <Link
            to="/signin"
            className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-[10px] bg-accent px-3.5 text-[13px] font-medium text-[var(--accent-contrast)] shadow-[0_1px_2px_rgba(0,0,0,0.08),inset_0_1px_0_rgba(255,255,255,0.15)] transition-colors duration-[var(--dur-fast)] hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            Sign in
            <ArrowRight aria-hidden className="size-3.5" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    </header>
  )
}

/* ==================================================================== */

function HeroRise({ children, delay = 0 }: { children: React.ReactNode; delay?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div
      initial={reduce ? undefined : { y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.45, ease: EASE_OUT, delay: reduce ? 0 : delay / 1000 }}
    >
      {children}
    </motion.div>
  )
}

function Hero() {
  const reduce = useReducedMotion()
  return (
    <section className="relative isolate overflow-hidden border-b border-border bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,color-mix(in_srgb,var(--accent)_9%,transparent),transparent_70%)]">
      <DispatchScene className="opacity-[0.8] [mask-image:linear-gradient(to_bottom,black_60%,transparent_98%)]" />
      <div className="relative mx-auto grid w-full max-w-[1280px] grid-cols-1 items-center gap-10 px-5 py-16 md:py-24 lg:grid-cols-[minmax(0,5.5fr)_minmax(0,6.5fr)] lg:gap-14">
        <div>
          <HeroRise delay={30}>
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--accent-line)] bg-accent-tint px-3 py-1 text-[12px] font-medium text-accent">
              <Activity aria-hidden className="size-3.5" />
              <span>Calibrated Decision Support for Emergency Dispatch</span>
            </div>
          </HeroRise>

          <HeroRise delay={70}>
            <h1 className="mt-4 text-[38px] leading-[44px] font-semibold tracking-[-0.025em] text-text sm:text-[52px] sm:leading-[58px]">
              The AI suggests a priority. <br className="hidden sm:inline" />
              <span className="text-soft">The dispatcher decides.</span>
            </h1>
          </HeroRise>

          <HeroRise delay={110}>
            <p className="mt-5 max-w-[52ch] text-[15px] leading-[25px] text-soft">
              Real-time protocol retrieval, calibrated confidence assessment, and strict human-in-the-loop oversight. Built to assist emergency responders without autonomous dispatch risk.
            </p>
          </HeroRise>

          <HeroRise delay={150}>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/signin">
                <span className="inline-flex h-11 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-[var(--accent-contrast)] shadow-[0_1px_3px_rgba(0,0,0,0.1),inset_0_1px_0_rgba(255,255,255,0.2)] transition-all duration-[var(--dur-fast)] hover:bg-accent-hover active:scale-[0.98]">
                  Open Console
                  <ArrowRight aria-hidden className="size-4" strokeWidth={1.5} />
                </span>
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-border bg-surface px-4 text-[14px] font-medium text-text shadow-[var(--shadow-hair)] transition-colors duration-[var(--dur-fast)] hover:bg-surface-2 hover:border-border-strong"
              >
                Explore Workflow
              </a>
            </div>
          </HeroRise>

          <HeroRise delay={190}>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-6 text-[12px] text-soft">
              <span className="flex items-center gap-1.5">
                <ShieldCheck aria-hidden className="size-4 text-ok" />
                Verified Protocol Citations
              </span>
              <span className="flex items-center gap-1.5">
                <Lock aria-hidden className="size-4 text-accent" />
                Zero Autonomous Dispatch Path
              </span>
              <span className="flex items-center gap-1.5">
                <FileCheck2 aria-hidden className="size-4 text-warn" />
                Audited Decision Log
              </span>
            </div>
          </HeroRise>
        </div>

        <motion.div
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: reduce ? 0 : 0.12 }}
        >
          <HeroProductSurface />
        </motion.div>
      </div>
    </section>
  )
}

/** A crisp, real HTML render of the active-call screen. */
function HeroProductSurface() {
  return (
    <div className="overflow-hidden rounded-[12px] border border-border bg-surface shadow-[var(--shadow-pop)] ring-1 ring-[var(--accent-line)]">
      {/* window chrome */}
      <div className="flex items-center justify-between border-b border-border bg-surface-2 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex gap-1.5" aria-hidden>
            <span className="size-2 rounded-full bg-border-strong" />
            <span className="size-2 rounded-full bg-border-strong" />
            <span className="size-2 rounded-full bg-border-strong" />
          </span>
          <span className="font-mono text-[11px] text-soft">console / calls / CALL-0142</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-soft">
            <Radio aria-hidden className="size-3 text-ok" />
            Audio Stream Active
          </span>
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {/* call bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[13px] font-semibold text-text">CALL-0142</span>
            <span className="inline-flex h-[20px] items-center gap-1.5 rounded-full border border-[var(--danger-line)] bg-[var(--danger-tint)] px-2 text-[10px] font-semibold uppercase tracking-[0.06em] text-danger">
              <span className="breathing-dot size-1.5 rounded-full bg-danger" aria-hidden />
              Live
            </span>
            <span className="text-[12px] text-soft">Chest pain, acute onset</span>
          </div>
          <span data-num className="font-mono text-[12px] font-medium text-faint">
            03:04
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* transcript */}
          <div className="flex flex-col rounded-[10px] border border-border bg-surface-2/40">
            <div className="flex items-center justify-between border-b border-border px-3 py-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-faint">
                Live Speech Transcript
              </span>
              <span className="text-[10px] text-soft">EN</span>
            </div>
            <div className="space-y-2.5 p-3">
              {[
                { who: 'Caller', text: 'I can hear him breathing heavily from the next room.' },
                { who: 'Dispatcher', text: 'Is he conscious and able to speak in full sentences?' },
                { who: 'Caller', text: 'Conscious, but he cannot finish a sentence.', flag: true },
              ].map((l) => (
                <div key={l.text}>
                  <p className="text-[9px] font-semibold uppercase tracking-[0.06em] text-faint">{l.who}</p>
                  <p className={cn('mt-0.5 text-[11px] leading-[1.5] text-text', l.flag && 'rounded-[4px] border border-[var(--warn-line)] bg-[var(--warn-tint)] px-1.5 py-1 font-medium')}>
                    {l.text}
                  </p>
                </div>
              ))}
              <div className="flex items-center gap-1.5 pt-1 text-[10px] text-soft">
                <span className="flex items-end gap-[3px]" aria-hidden>
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="wave-dot size-[3px] rounded-full bg-accent" style={{ animationDelay: `${i * 180}ms` }} />
                  ))}
                </span>
                <span>Transcribing incoming audio…</span>
              </div>
            </div>
          </div>

          {/* AI card */}
          <div className="flex flex-col rounded-[10px] border border-[var(--accent-line)] bg-surface shadow-[var(--shadow-card)] ring-1 ring-[var(--accent-line)]">
            <div className="flex items-center justify-between border-b border-border px-3 py-2 bg-surface">
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-accent">
                <ShieldCheck aria-hidden className="size-3 text-accent" strokeWidth={1.5} />
                Suggested Priority
              </span>
              <span className="font-mono text-[10px] text-faint">Rule-grounded</span>
            </div>
            <div className="p-3">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[9px] font-semibold uppercase tracking-[0.06em] text-faint">Recommended Level</span>
                  <div className="mt-1">
                    <LevelPill level="D" />
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[9px] font-semibold uppercase tracking-[0.06em] text-faint">Confidence</span>
                  <p className="font-mono text-[13px] font-semibold text-text">91%</p>
                  <div className="mt-1 h-[4px] w-16 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full w-[91%] rounded-full bg-accent" />
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-[8px] border border-border bg-surface-2/60 p-2 text-[11px] leading-relaxed text-soft">
                <span className="font-medium text-text">Send:</span> Priority dispatch ambulance with ALS capability.
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-1 rounded-[6px] border border-border bg-surface px-2 py-1 text-[10px] text-soft">
                <span className="inline-flex items-center gap-1 font-mono text-text">
                  <BookOpen aria-hidden className="size-3 text-accent" />
                  CHEST-D-01
                </span>
                <VerifiedMark ok />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-1 rounded-[6px] border border-border bg-surface-2 p-0.5 text-[10px]">
                <span className="rounded-[4px] border border-border bg-surface py-1 text-center font-medium text-text shadow-[var(--shadow-hair)]">
                  Accept D
                </span>
                <span className="py-1 text-center text-soft">Override</span>
                <span className="py-1 text-center text-soft">Take over</span>
              </div>
            </div>
          </div>
        </div>

        {/* dispatch row */}
        <div className="mt-4 flex items-center justify-between gap-3 rounded-[10px] border border-border bg-surface-2/60 px-3 py-2 text-[11px] text-soft">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 aria-hidden className="size-3.5 text-ok" />
            Decision confirmation required before CAD dispatch
          </span>
          <span className="rounded-[6px] bg-accent px-2.5 py-1 text-[11px] font-medium text-[var(--accent-contrast)] shadow-[0_1px_2px_rgba(0,0,0,0.1)]">
            Confirm dispatch
          </span>
        </div>
      </div>
    </div>
  )
}

/* ==================================================================== */

function TelemetryBanner() {
  const stats = [
    { label: 'Triage Levels', value: '5 (A–E)', hint: 'Standardized emergency acuity scale' },
    { label: 'Autonomous Actions', value: '0', hint: '100% human-verified dispatching' },
    { label: 'Protocol Grounding', value: '100%', hint: 'Every suggestion cites a clinical rule' },
    { label: 'Audit Trail', value: 'Complete', hint: 'Every override audited with reason' },
  ]

  return (
    <section aria-label="Operational standards" className="border-b border-border bg-surface py-6">
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-2 gap-4 px-5 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="border-l border-border pl-4 first:border-l-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">{s.label}</p>
            <p className="mt-1 font-mono text-[20px] font-semibold tracking-tight text-text">{s.value}</p>
            <p className="mt-0.5 text-[11px] text-soft">{s.hint}</p>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ==================================================================== */

const STEPS = [
  {
    n: '01',
    title: 'Listen & Stream',
    body: 'Incoming caller speech is streamed and transcribed live with zero retention of private audio recordings.',
    marker: 'Live transcription stream',
  },
  {
    n: '02',
    title: 'Protocol Retrieval',
    body: 'The real-time conversation is matched against authorized clinical protocols and specific triage criteria.',
    marker: 'Exact rule citation (e.g. CHEST-D-01)',
  },
  {
    n: '03',
    title: 'Verification & Safety',
    body: 'Citations are checked for textual support. Red flags, missing info, or low confidence trigger instant hand-off.',
    marker: 'Calibrated confidence & citation status',
  },
  {
    n: '04',
    title: 'Dispatcher Decision',
    body: 'The dispatcher reviews the suggestion, accepts or overrides with an audited reason, and confirms dispatch.',
    marker: 'Two-stage human confirmation',
  },
]

function HowItWorks() {
  return (
    <section id="how-it-works" className="relative isolate scroll-mt-16 overflow-hidden border-b border-border bg-surface-2/60">
      <DispatchScene variant="band" drive="scroll" className="opacity-[0.9]" />
      <div className="relative mx-auto w-full max-w-[1280px] px-5 py-16 md:py-24">
        <Reveal>
          <div className="flex flex-col items-start gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-accent">Clinical Pipeline</span>
            <h2 className="text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-text sm:text-[36px] sm:leading-[42px]">
              How the assistant works
            </h2>
            <p className="mt-1 max-w-[58ch] text-[14px] leading-relaxed text-soft">
              Every phase of the pipeline is observable, transparent, and grounded in verifiable protocol rules.
            </p>
          </div>
        </Reveal>

        <div className="relative mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 60}>
              <div
                className={cn(
                  'group relative flex h-full flex-col justify-between rounded-[10px] border bg-surface p-5 shadow-[var(--shadow-card)]',
                  'transition-all duration-[var(--dur-base)] ease-[var(--ease-out)]',
                  'hover:border-[var(--accent-line)] hover:shadow-[var(--shadow-pop)]',
                  i === 0 ? 'border-[var(--accent-line)]' : 'border-border',
                )}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[12px] font-semibold text-accent">{s.n}</span>
                    <span
                      aria-hidden
                      className={cn(
                        'grid size-6 place-items-center rounded-[6px] border text-[11px] transition-colors duration-[var(--dur-base)]',
                        i === 0
                          ? 'border-[var(--accent-line)] bg-accent-tint text-accent'
                          : 'border-border bg-surface-2 text-faint group-hover:text-accent',
                      )}
                    >
                      {i + 1}
                    </span>
                  </div>
                  <h3 className="mt-4 text-[16px] leading-6 font-semibold text-text">{s.title}</h3>
                  <p className="mt-2 text-[13px] leading-relaxed text-soft">{s.body}</p>
                </div>
                <p className="mt-4 border-t border-border pt-3 font-mono text-[11px] text-faint">{s.marker}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ==================================================================== */

const SAFETY = [
  {
    title: 'Zero Autonomous Dispatch Authority',
    body: 'The assistant has no dispatch credentials and cannot alert emergency units independently. A human dispatcher reviews and explicitly confirms every recommendation.',
  },
  {
    title: 'Transparent Protocol Grounding & Verification',
    body: 'Every suggested priority cites an explicit protocol rule and supporting clinical text. A failed citation check immediately cancels automated recommendations and hands off.',
  },
  {
    title: 'Deterministic Hand-Off on Ambiguity or Red Flags',
    body: 'Any high-risk phrase, conflicting symptom answer, or sub-threshold confidence forces a clean hand-off with an unambiguous reason code.',
  },
  {
    title: 'Mandatory Auditing on Dispatch Overrides',
    body: 'If a dispatcher chooses to deviate from the AI recommendation, a mandatory documented reason is captured for clinical quality assurance and research audits.',
  },
]

const REASONS = ['LOW_CONFIDENCE', 'MISSING_INFO', 'RED_FLAG', 'CITATION_FAILED', 'CONFLICTING_ANSWERS'] as const

function Safety() {
  return (
    <section id="safety" className="scroll-mt-16 border-b border-border bg-surface py-16 md:py-24">
      <div className="mx-auto grid w-full max-w-[1280px] grid-cols-1 gap-10 px-5 lg:grid-cols-[minmax(0,4.5fr)_minmax(0,7.5fr)] lg:gap-16">
        <Reveal>
          <div className="lg:sticky lg:top-24">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-accent">Safety Architecture</span>
            <h2 className="mt-2 text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-text sm:text-[36px] sm:leading-[42px]">
              Clinical safeguards
            </h2>
            <p className="mt-3 max-w-[44ch] text-[14px] leading-relaxed text-soft">
              Designed according to human-in-the-loop medical software principles to prioritize patient safety and operational accountability.
            </p>

            <div className="mt-6 rounded-[10px] border border-[var(--accent-line)] bg-accent-tint p-4 shadow-[var(--shadow-card)]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-accent">Audited Decision Pipeline</p>
              <div className="mt-2 flex flex-col gap-1.5 font-mono text-[11px] text-text">
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent" />
                  <span>AI Suggestion generated</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent" />
                  <span>Dispatcher evaluates protocol rule</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-accent" />
                  <span>Dispatcher accepts or overrides</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  <span>Final dispatch confirmed & logged</span>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="flex flex-col gap-3.5">
          {SAFETY.map((s, i) => (
            <Reveal key={s.title} delay={i * 60}>
              <div className="rounded-[10px] border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-colors duration-[var(--dur-base)] hover:border-border-strong">
                <div className="flex items-start gap-3.5">
                  <span
                    className={cn(
                      'mt-0.5 grid size-8 shrink-0 place-items-center rounded-[8px] border font-mono text-[12px] font-semibold',
                      i === 0
                        ? 'border-[var(--accent-line)] bg-accent-tint text-accent'
                        : 'border-border bg-surface-2 text-soft',
                    )}
                  >
                    {i + 1}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[15px] leading-6 font-semibold text-text">{s.title}</h3>
                    <p className="mt-1.5 max-w-[58ch] text-[13px] leading-relaxed text-soft">{s.body}</p>
                    {i === 2 ? (
                      <div className="mt-3.5 flex flex-wrap items-center gap-1.5 border-t border-border pt-3">
                        <span className="text-[11px] font-medium text-faint">Active reason codes:</span>
                        {REASONS.map((r) => (
                          <ReasonPill key={r} reason={r} />
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ==================================================================== */

const MEASURES = [
  {
    tag: 'Safety',
    title: 'Asymmetric Under/Over-Triage Costs',
    body: 'Under-triage (underestimating severity) is heavily penalized compared to over-triage to ensure clinical safety on life-threatening calls.',
  },
  {
    tag: 'Calibration',
    title: 'Probability Calibration (ECE)',
    body: 'Confidence scores are calibrated using temperature scaling so that an 85% confidence score accurately reflects an 85% probability of correctness.',
  },
  {
    tag: 'Evidence',
    title: 'Citation Validity Verification',
    body: 'Automated retrieval-augmented checks verify that the cited clinical rule explicitly supports the suggested priority level.',
  },
  {
    tag: 'Robustness',
    title: 'Acoustic & Noise Stress Testing',
    body: 'Systems are benchmarked across clean audio channels as well as noisy, interrupted telephonic conditions.',
  },
]

function Evaluation() {
  return (
    <section id="evaluation" className="relative isolate scroll-mt-16 overflow-hidden border-b border-border bg-surface-2/60">
      <DispatchScene variant="band" drive="scroll" className="opacity-[0.85]" />
      <div className="relative mx-auto w-full max-w-[1280px] px-5 py-16 md:py-24">
        <Reveal>
          <div className="flex flex-col items-start gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-accent">Rigorous Benchmarks</span>
            <h2 className="text-[28px] leading-[34px] font-semibold tracking-[-0.015em] text-text sm:text-[36px] sm:leading-[42px]">
              Scientific evaluation framework
            </h2>
            <p className="mt-1 max-w-[62ch] text-[14px] leading-relaxed text-soft">
              A comprehensive evaluation suite measuring accuracy, coverage, severe miss rates, and safety tradeoffs across four baseline architectures.
            </p>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-4 md:grid-cols-2">
          {MEASURES.map((m, i) => (
            <Reveal key={m.title} delay={i * 50}>
              <div className="h-full rounded-[10px] border border-border bg-surface p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-[15px] leading-6 font-semibold text-text">{m.title}</h3>
                  <span className="mt-0.5 shrink-0 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.06em] text-faint">
                    {m.tag}
                  </span>
                </div>
                <p className="mt-2 text-[13px] leading-relaxed text-soft">{m.body}</p>
              </div>
            </Reveal>
          ))}
        </div>

        <Reveal delay={80}>
          <div className="mt-6 flex flex-col items-start gap-4 rounded-[10px] border border-[var(--accent-line)] bg-accent-tint p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[14px] font-semibold text-text">Explore the interactive evaluation console.</p>
              <p className="mt-0.5 text-[12px] text-soft">Researchers can analyze risk-coverage trade-offs, examine severe misses, and fine-tune cost thresholds.</p>
            </div>
            <Link
              to="/signin"
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] bg-accent px-4 text-[13px] font-medium text-[var(--accent-contrast)] shadow-[0_1px_2px_rgba(0,0,0,0.08)] transition-colors duration-[var(--dur-fast)] hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              Sign In to Console
              <ArrowRight aria-hidden className="size-3.5" strokeWidth={1.5} />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

/* ==================================================================== */

function Footer() {
  return (
    <footer className="mx-auto w-full max-w-[1280px] px-5 py-12">
      <div className="rounded-[12px] border border-border bg-surface p-7 shadow-[var(--shadow-card)]">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Mark className="text-text" />
              <span className="text-[14px] font-semibold tracking-tight text-text">Triage Assistant Console</span>
            </div>
            <p className="mt-2 max-w-[46ch] text-[12px] leading-relaxed text-soft">
              Real-time protocol retrieval and decision support prototype for simulated emergency medical dispatch.
            </p>
          </div>

          <div className="flex gap-10 text-[12px]">
            <div className="flex flex-col gap-2.5 text-soft">
              <span className="label">Documentation</span>
              <a href="#how-it-works" className="hover:text-text transition-colors">Workflow</a>
              <a href="#safety" className="hover:text-text transition-colors">Safeguards</a>
              <a href="#evaluation" className="hover:text-text transition-colors">Evaluation</a>
            </div>
            <div className="flex flex-col gap-2.5 text-soft">
              <span className="label">Operations</span>
              <Link to="/signin" className="font-medium text-accent hover:underline">Dispatcher Sign-In</Link>
              <Link to="/signin" className="hover:text-text transition-colors">Research Access</Link>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-4">
          <SimNotice />
        </div>
      </div>
    </footer>
  )
}
