import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { GRACE_MS, idleAction } from '../../lib/idle'
import { hasActiveCall } from '../../lib/activity'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Overlays'

const INPUT_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const

/** Signs the person out after 15 idle minutes with no live call. A live call never signs anyone out. */
export function IdleGuard() {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const lastInput = React.useRef(Date.now())
  const warnedAt = React.useRef<number | null>(null)
  const [warning, setWarning] = React.useState(false)
  const [left, setLeft] = React.useState(Math.round(GRACE_MS / 1000))

  const stay = React.useCallback(() => {
    lastInput.current = Date.now()
    warnedAt.current = null
    setWarning(false)
  }, [])

  React.useEffect(() => {
    const onInput = () => {
      // Input while the dialog is open does not count: the person must answer the dialog.
      if (warnedAt.current === null) lastInput.current = Date.now()
    }
    INPUT_EVENTS.forEach((e) => window.addEventListener(e, onInput, { passive: true }))
    const tick = window.setInterval(() => {
      const now = Date.now()
      const action = idleAction(now, lastInput.current, hasActiveCall(), warnedAt.current)
      if (action === 'warn') {
        warnedAt.current = now
        setLeft(Math.round(GRACE_MS / 1000))
        setWarning(true)
      } else if (action === 'signout') {
        warnedAt.current = null
        setWarning(false)
        void signOut().then(() => navigate('/signin'))
      } else if (warnedAt.current !== null) {
        // A call opened while the dialog was up: close it and carry on.
        if (hasActiveCall()) stay()
        else setLeft(Math.max(0, Math.round((GRACE_MS - (now - warnedAt.current)) / 1000)))
      }
    }, 1000)
    return () => {
      INPUT_EVENTS.forEach((e) => window.removeEventListener(e, onInput))
      window.clearInterval(tick)
    }
  }, [navigate, signOut, stay])

  return (
    <Dialog
      open={warning}
      onOpenChange={(v) => {
        if (!v) stay()
      }}
      title="Still there?"
      description={`You will be signed out in ${left} seconds because there has been no activity.`}
      footer={
        <Button variant="primary" onClick={stay}>
          Stay signed in
        </Button>
      }
    />
  )
}
