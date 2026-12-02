import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { CheckCircle2, Info, X, AlertTriangle } from 'lucide-react'
import * as React from 'react'
import { cn } from '../../lib/cn'
import { DUR, EASE_OUT } from '../../lib/motion'

type ToastTone = 'ok' | 'info' | 'warn'

interface ToastItem {
  id: number
  title: string
  detail?: string
  tone: ToastTone
}

interface ToastContextValue {
  toast: (t: Omit<ToastItem, 'id'>) => void
}

const ToastContext = React.createContext<ToastContextValue | null>(null)

export function useToast() {
  const ctx = React.useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}

const icons: Record<ToastTone, React.ReactNode> = {
  ok: <CheckCircle2 aria-hidden className="size-4 text-ok" strokeWidth={1.5} />,
  info: <Info aria-hidden className="size-4 text-accent" strokeWidth={1.5} />,
  warn: <AlertTriangle aria-hidden className="size-4 text-warn" strokeWidth={1.5} />,
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = React.useState<ToastItem[]>([])
  const reduce = useReducedMotion()
  const timers = React.useRef<Record<number, number>>({})

  const dismiss = React.useCallback((id: number) => {
    setItems((prev) => prev.filter((i) => i.id !== id))
    window.clearTimeout(timers.current[id])
    delete timers.current[id]
  }, [])

  const toast = React.useCallback(
    (t: Omit<ToastItem, 'id'>) => {
      const id = Date.now() + Math.random()
      setItems((prev) => [...prev.slice(-2), { ...t, id }])
      timers.current[id] = window.setTimeout(() => dismiss(id), 3500)
    },
    [dismiss],
  )

  React.useEffect(() => () => Object.values(timers.current).forEach(window.clearTimeout), [])

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              key={item.id}
              layout={!reduce}
              initial={{ opacity: 0, x: reduce ? 0 : 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: reduce ? 0 : 24 }}
              transition={{ duration: DUR.base, ease: EASE_OUT }}
              className={cn(
                'pointer-events-auto overflow-hidden rounded-[10px] border border-border bg-surface shadow-[var(--shadow-pop)]',
              )}
            >
              <div className="flex items-start gap-2.5 p-3">
                <span className="mt-0.5 shrink-0">{icons[item.tone]}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium leading-5 text-text">{item.title}</p>
                  {item.detail ? (
                    <p className="mt-0.5 text-[12px] leading-4 text-soft">{item.detail}</p>
                  ) : null}
                </div>
                <button
                  onClick={() => dismiss(item.id)}
                  aria-label="Dismiss notification"
                  className="-mr-1 -mt-1 grid size-6 shrink-0 place-items-center rounded-[6px] text-faint transition-colors duration-[var(--dur-fast)] hover:bg-surface-2 hover:text-text"
                >
                  <X aria-hidden className="size-3.5" strokeWidth={1.5} />
                </button>
              </div>
              <div className="h-px bg-border">
                <div className="toast-progress h-px bg-accent/60" />
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}
