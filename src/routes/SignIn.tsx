import * as React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, AlertCircle, ShieldCheck, Activity } from 'lucide-react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ApiError } from '../lib/api'
import { useAuth } from '../lib/auth'
import { cn } from '../lib/cn'
import { EASE_OUT } from '../lib/motion'
import { homeFor, ROLE_LABEL, ROLES, type Role } from '../lib/roles'
import { Button } from '../components/ui/Button'
import { Field } from '../components/ui/Field'
import { Select } from '../components/ui/Controls'
import { CallRipple } from '../components/ui/CallRipple'
import { Logo, Mark, SimNotice } from '../components/ui/Logo'
import { ThemeToggle } from '../components/ui/Primitives'

const POINTS = [
  { label: 'Suggests a level', detail: 'A to E, backed by verifiable protocol rules' },
  { label: 'Hands off when unsure', detail: 'Red flags, unclear audio, or failed citations force an immediate hand-off' },
  { label: 'Human confirms every dispatch', detail: 'The assistant has zero autonomous dispatch capability' },
]

const ROLE_DESCRIPTIONS: Record<Role, string> = {
  dispatcher: 'Live call handling, speech transcript streaming, suggestion review & audited decisions.',
  clinician: 'Redacted field review, post-dispatch clinical assessment & triage agreement logging.',
  researcher: 'System benchmarks, expected cost matrix calibration & India draft protocol review.',
  reviewer: 'Blinded multi-case clinical validation study with CSV export.',
}

const PRESET_USERS: { id: string; role: Role; label: string }[] = [
  { id: 'DSP-014', role: 'dispatcher', label: 'DSP-014' },
  { id: 'CLN-002', role: 'clinician', label: 'CLN-002' },
  { id: 'RES-001', role: 'researcher', label: 'RES-001' },
  { id: 'REV-005', role: 'reviewer', label: 'REV-005' },
]

export default function SignIn() {
  const { session, signIn } = useAuth()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [name, setName] = React.useState('')
  const [role, setRole] = React.useState<Role>('dispatcher')
  const [error, setError] = React.useState('')
  const [busy, setBusy] = React.useState(false)

  if (session) return <Navigate to={homeFor(session.role)} replace />

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) {
      setError('Enter a name or ID.')
      return
    }
    setBusy(true)
    try {
      // The server decides the role and the mode; go where the session it returns belongs.
      const next = await signIn(name, role)
      navigate(homeFor(next.role))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Sign in failed. Try again.')
      setBusy(false)
    }
  }

  const applyPreset = (preset: typeof PRESET_USERS[0]) => {
    setName(preset.id)
    setRole(preset.role)
    setError('')
  }

  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Left Operations Showcase */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-[#1c1e23] bg-[#08090b] p-10 lg:flex text-white selection:bg-accent/30">
        <div className="relative z-10 flex items-center justify-between">
          <Logo tone="inverse" />
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-white/10 bg-white/5 px-2.5 py-1.5 text-[12px] text-[#9a9ba3] shadow-sm backdrop-blur-sm transition-all duration-[var(--dur-fast)] hover:border-white/20 hover:text-white"
          >
            <ArrowLeft aria-hidden className="size-3.5" strokeWidth={1.5} />
            Back to site
          </Link>
        </div>

        {/* Ambient background glows */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_70%_at_18%_18%,rgba(91,130,255,0.12),transparent_60%),radial-gradient(70%_60%_at_92%_92%,rgba(95,211,154,0.06),transparent_62%)]" />

        <div className="relative z-10 my-auto max-w-[460px] py-12">
          <div className="mb-6 flex items-center gap-3">
            <CallRipple tone="inverse" size={56} className="-ml-1" />
            <div>
              <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9a9ba3]">
                <Activity aria-hidden className="size-3 text-emerald-400" />
                Dispatch Telemetry System
              </span>
              <p className="mt-0.5 text-[13px] text-white/80">Active research prototype console</p>
            </div>
          </div>

          <h2 className="text-[32px] leading-[38px] font-semibold tracking-[-0.02em] text-[#ededef]">
            The assistant suggests. <br />
            <span className="text-[#9a9ba3]">You decide.</span>
          </h2>

          <p className="mt-4 text-[13.5px] leading-relaxed text-[#9a9ba3]">
            High-reliability decision support for simulated 911/emergency dispatch. Designed to protect caller safety through grounded medical protocols and human sovereignty.
          </p>

          <ul className="mt-8 space-y-3.5 border-t border-[#24262b] pt-6">
            {POINTS.map((s, i) => (
              <li key={s.label} className="flex items-start gap-3">
                <span className="relative mt-1 flex size-2 shrink-0">
                  <span
                    className={cn('absolute inline-flex size-2 rounded-full bg-[#5fd39a]', !reduce && 'breathing-dot')}
                    style={{ animationDelay: `${i * 350}ms` }}
                  />
                </span>
                <div>
                  <span className="block text-[13px] font-medium text-[#ededef]">{s.label}</span>
                  <span className="block text-[12px] leading-relaxed text-[#9a9ba3]">{s.detail}</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer info inside sidebar */}
        <div className="relative z-10 border-t border-[#1c1e23] pt-4 text-[11px] text-[#71727a]">
          <span>Institutional Research Prototype · Not for Unsupervised Clinical Use</span>
        </div>
      </aside>

      {/* Right Sign-in Form Panel */}
      <main className="flex flex-col justify-between bg-bg px-6 py-8 sm:px-12">
        <div className="flex items-center justify-between lg:justify-end">
          <Link to="/" className="inline-flex items-center gap-2 lg:hidden">
            <Mark className="text-text" />
            <span className="text-[13px] font-semibold text-text">Triage Assistant</span>
          </Link>
          <ThemeToggle />
        </div>

        <div className="mx-auto flex w-full max-w-[400px] flex-col justify-center py-10">
          <div className="mb-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-soft">
              <ShieldCheck aria-hidden className="size-3 text-accent" />
              Console Access
            </span>
            <h1 className="mt-3 text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Sign in</h1>
            <p className="mt-1 text-[13px] text-soft">
              Enter your provisioned staff identifier or select a research role.
            </p>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            <Field
              label="Name or ID"
              autoComplete="username"
              placeholder="e.g. DSP-014"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError('')
              }}
              autoFocus
            />

            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="role" className="text-[12px] leading-4 font-medium text-soft">
                  Role
                </label>
                <span className="text-[11px] text-faint">Access Level</span>
              </div>
              <Select
                id="role"
                label="Role"
                value={role}
                onChange={(r) => {
                  setRole(r)
                  setError('')
                }}
                options={ROLES.map((r) => ({ value: r, label: ROLE_LABEL[r] }))}
              />
              <p className="mt-0.5 text-[11px] leading-relaxed text-soft">
                {ROLE_DESCRIPTIONS[role]}
              </p>
            </div>

            {/* Quick Demo Presets */}
            <div className="rounded-[10px] border border-border bg-surface-2/60 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                Quick Test Roles
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {PRESET_USERS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-[6px] border px-2 py-1 font-mono text-[11px] font-medium transition-all duration-[var(--dur-fast)]',
                      name === preset.id && role === preset.role
                        ? 'border-accent-line bg-accent-tint text-accent shadow-sm'
                        : 'border-border bg-surface text-soft hover:border-border-strong hover:text-text',
                    )}
                  >
                    <span>{preset.label}</span>
                    <span className="text-[10px] text-faint">({preset.role.slice(0, 4)})</span>
                  </button>
                ))}
              </div>
            </div>

            <AnimatePresence>
              {error ? (
                <motion.div
                  initial={{ opacity: 0, y: reduce ? 0 : -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2, ease: EASE_OUT }}
                  className="flex items-start gap-2 rounded-[10px] border border-[var(--danger-line)] bg-[var(--danger-tint)] px-3 py-2.5"
                  role="alert"
                >
                  <AlertCircle aria-hidden className="mt-0.5 size-4 shrink-0 text-danger" strokeWidth={1.5} />
                  <p className="text-[12px] leading-relaxed text-danger">{error}</p>
                </motion.div>
              ) : null}
            </AnimatePresence>

            <Button type="submit" variant="primary" size="lg" full loading={busy} className="mt-2">
              Continue
            </Button>
          </form>
        </div>

        <footer className="mt-auto border-t border-border pt-4">
          <SimNotice />
        </footer>
      </main>
    </div>
  )
}
