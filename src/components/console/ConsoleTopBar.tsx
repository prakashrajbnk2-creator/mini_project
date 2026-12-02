import * as React from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { ChevronDown, LogOut, Menu as MenuIcon, Moon, Sun, Volume2, VolumeX } from 'lucide-react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { cn } from '../../lib/cn'
import { DUR, EASE_IN_OUT } from '../../lib/motion'
import { modeChipVisible } from '../../lib/mode'
import { canOpen, FIELD_PATH, homeFor, ROLE_LABEL } from '../../lib/roles'
import { Logo } from '../ui/Logo'
import { DropdownMenu, Menu } from '../ui/Overlays'
import { setRingSound, useRingSound } from '../../lib/ring'
import { ModeChip } from './ModeChip'
import { Dialog } from '../ui/Overlays'
import { usePresence } from '../../lib/presence-context'
import type { PresenceStatus } from '../../lib/types'

const RESEARCH = [
  { to: '/console/evaluation', label: 'Evaluation' },
  { to: '/console/kb', label: 'Knowledge base' },
  { to: '/console/costs', label: 'Costs' },
  { to: '/review', label: 'Reviewer study' },
  { to: FIELD_PATH, label: 'Field review' },
]

const NAV = [
  { to: '/console/dashboard', label: 'Dashboard' },
  { to: '/console/calls', label: 'Calls' },
]

const CLINICIAN_NAV = [{ to: FIELD_PATH, label: 'Field review' }]

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent'
const navItem =
  'relative inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-[999px] px-3 text-[13px] font-medium transition-colors duration-[var(--dur-fast)]'

/** Two letters for the avatar: first letters of a two-word name, otherwise the first two characters of the ID. */
function initialsOf(userId: string) {
  const words = userId.trim().split(/\s+/).filter(Boolean)
  const raw = words.length > 1 ? words.map((w) => w[0]).join('') : (words[0] ?? '?')
  return raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 2).toUpperCase() || '?'
}

const STATUS_LABEL: Record<PresenceStatus, string> = { online: 'Online', away: 'Away', offline: 'Offline' }

function PresenceDot({ status, className = '' }: { status: PresenceStatus; className?: string }) {
  const color = status === 'online' ? 'bg-emerald-500' : status === 'away' ? 'bg-amber-500' : 'bg-faint'
  return <span aria-hidden className={cn('inline-block size-2.5 shrink-0 rounded-full ring-2 ring-surface', color, className)} />
}

export function ConsoleTopBar() {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const reduce = useReducedMotion()
  const ringOn = useRingSound()
  const presence = usePresence()
  const [teamOpen, setTeamOpen] = React.useState(false)
  const [dark, setDark] = React.useState(() => document.documentElement.classList.contains('dark'))
  if (!session) return null

  const calls = canOpen(session.role, '/console/calls')
  const research = session.role === 'researcher'
  const inResearch = RESEARCH.some((r) => pathname === r.to)
  const items = calls ? NAV : session.role === 'clinician' ? CLINICIAN_NAV : []

  const toggleTheme = () => {
    const next = !dark
    document.documentElement.classList.toggle('dark', next)
    document.documentElement.classList.toggle('light', !next)
    document.documentElement.style.colorScheme = next ? 'dark' : 'light'
    localStorage.setItem('ta-theme', next ? 'dark' : 'light')
    setDark(next)
  }

  const pill = (
    <motion.span
      layoutId="nav-pill"
      aria-hidden
      className="absolute inset-0 rounded-[999px] border border-[var(--accent-line)] bg-[var(--accent-tint)]"
      transition={{ duration: DUR.base, ease: EASE_IN_OUT }}
      style={reduce ? { transition: 'none' } : undefined}
    />
  )

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-[10px]">
      <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-3 px-4 lg:gap-5 lg:px-5">
        <div className="flex flex-1 items-center gap-3">
          <Link to={homeFor(session.role)} className={cn('shrink-0 rounded-[6px]', focus)}>
            <Logo />
          </Link>
        </div>

        <nav aria-label="Console" className="relative hidden shrink-0 items-center gap-1 md:flex">
          {items.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => cn(navItem, focus, isActive ? 'text-text' : 'text-soft hover:text-text')}
            >
              {({ isActive }) => (
                <>
                  {isActive ? pill : null}
                  <span className="relative">{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
          {research ? (
            <DropdownMenu
              align="start"
              trigger={
                <button type="button" className={cn(navItem, focus, inResearch ? 'text-text' : 'text-soft hover:text-text')}>
                  {inResearch ? pill : null}
                  <span className="relative">Research</span>
                  <ChevronDown aria-hidden className="relative size-3.5" strokeWidth={1.5} />
                </button>
              }
            >
              {RESEARCH.map((r) => (
                <Menu.Item key={r.to} onSelect={() => navigate(r.to)}>
                  {r.label}
                </Menu.Item>
              ))}
            </DropdownMenu>
          ) : null}
        </nav>

        <div className="flex flex-1 items-center justify-end gap-2">
          <div className="md:hidden">
            <DropdownMenu
              align="end"
              trigger={
                <button
                  type="button"
                  aria-label="Open navigation"
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-border bg-surface px-2 text-[12px] text-soft hover:text-text',
                    focus,
                  )}
                >
                  <MenuIcon aria-hidden className="size-4" strokeWidth={1.5} />
                  Menu
                </button>
              }
            >
              {items.map((item) => (
                <Menu.Item key={item.to} onSelect={() => navigate(item.to)}>
                  {item.label}
                </Menu.Item>
              ))}
              {research ? (
                <>
                  {items.length > 0 ? <Menu.Separator /> : null}
                  {RESEARCH.map((r) => (
                    <Menu.Item key={r.to} onSelect={() => navigate(r.to)}>
                      {r.label}
                    </Menu.Item>
                  ))}
                </>
              ) : null}
            </DropdownMenu>
          </div>

          {modeChipVisible(session.deployment_mode, session.role) ? <ModeChip mode={session.deployment_mode} /> : null}

          <DropdownMenu
            trigger={
              <button
                type="button"
                aria-label={`User menu, ${STATUS_LABEL[presence.status]}`}
                className={cn(
                  'user-menu-trigger inline-flex h-8 max-w-[240px] items-center gap-2 rounded-[999px] border bg-surface p-1 xl:pr-2.5',
                  focus,
                )}
              >
                <span className="relative grid size-6 shrink-0 place-items-center rounded-full bg-surface-2 text-[10px] font-semibold text-text">
                  {initialsOf(session.user)}
                  <PresenceDot status={presence.status} className="absolute -bottom-0.5 -right-0.5" />
                </span>
                <span className="hidden truncate text-[12px] font-medium text-text xl:inline">{session.user}</span>
                <ChevronDown aria-hidden className="mr-1 size-3.5 shrink-0 text-soft xl:mr-0" strokeWidth={1.5} />
              </button>
            }
          >
            <div className="px-2 pb-2 pt-1.5">
              <p className="truncate text-[13px] font-medium text-text">{session.user}</p>
              <p className="text-[12px] text-faint">{ROLE_LABEL[session.role]}</p>
              <p className="mt-1 inline-flex items-center gap-2 text-[12px] text-soft">
                <PresenceDot status={presence.status} />{STATUS_LABEL[presence.status]}
                {!presence.connected ? <span className="text-faint">· reconnecting</span> : null}
              </p>
            </div>
            <Menu.Separator />
            <Menu.Item onSelect={() => { setTeamOpen(true); void presence.refresh().catch(() => {}) }}>
              <span className="grid size-4 place-items-center rounded-full border border-border text-[9px] font-semibold text-faint">{presence.members.length}</span>
              Team status
            </Menu.Item>
            <Menu.Item onSelect={() => void presence.setManualStatus(presence.status === 'away' ? 'automatic' : 'away')}>
              <PresenceDot status={presence.status === 'away' ? 'online' : 'away'} />
              {presence.status === 'away' ? 'Set active' : 'Set away'}
            </Menu.Item>
            <Menu.Separator />
            <Menu.Item onSelect={toggleTheme}>
              {dark ? (
                <Sun aria-hidden className="size-4 text-faint" strokeWidth={1.5} />
              ) : (
                <Moon aria-hidden className="size-4 text-faint" strokeWidth={1.5} />
              )}
              {dark ? 'Light theme' : 'Dark theme'}
            </Menu.Item>
            {calls ? (
              <Menu.Item onSelect={() => setRingSound(!ringOn)}>
                {ringOn ? (
                  <Volume2 aria-hidden className="size-4 text-faint" strokeWidth={1.5} />
                ) : (
                  <VolumeX aria-hidden className="size-4 text-faint" strokeWidth={1.5} />
                )}
                {ringOn ? 'Ring sound: on' : 'Ring sound: off'}
              </Menu.Item>
            ) : null}
            <Menu.Item
              destructive
              onSelect={() => {
                void signOut().then(() => navigate('/signin'))
              }}
            >
              <LogOut aria-hidden className="size-4" strokeWidth={1.5} />
              Sign out
            </Menu.Item>
          </DropdownMenu>
        </div>
      </div>
      <Dialog
        open={teamOpen}
        onOpenChange={setTeamOpen}
        title="Team status"
        description="Availability of provisioned staff. Status updates automatically while the console is open."
        width={420}
      >
        <div className="max-h-[55vh] overflow-y-auto">
          {presence.members.length ? (
            <ul className="divide-y divide-border">
              {presence.members.map((member) => (
                <li key={member.staff_id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium text-text">{member.display_name}</p>
                    <p className="text-[12px] text-faint">{ROLE_LABEL[member.role]}</p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-2 text-[12px] text-soft">
                    <PresenceDot status={member.status} />{STATUS_LABEL[member.status]}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-[13px] text-soft">No staff are available in the roster.</p>
          )}
        </div>
        {!presence.connected ? <p className="mt-3 text-[12px] text-faint">Live updates are reconnecting.</p> : null}
      </Dialog>
    </header>
  )
}
