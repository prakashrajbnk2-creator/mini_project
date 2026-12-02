import { Dialog as RDialog, Popover as RPopover, DropdownMenu as RMenu, Tooltip as RTooltip } from 'radix-ui'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import * as React from 'react'
import { X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { DUR, EASE_IN_OUT, EASE_OUT } from '../../lib/motion'

/* ============================ Dialog ============================ */

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  width = 460,
  onCloseAutoFocus,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  title: string
  description?: string
  children?: React.ReactNode
  footer?: React.ReactNode
  width?: number
  /** Called as the dialog closes; `preventDefault()` keeps focus from returning to the opener. */
  onCloseAutoFocus?: (e: Event) => void
}) {
  const reduce = useReducedMotion()
  return (
    <RDialog.Root open={open} onOpenChange={onOpenChange}>
      <RDialog.Portal forceMount>
        <AnimatePresence>
          {open ? (
            <>
              <RDialog.Overlay asChild forceMount>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: DUR.base, ease: EASE_IN_OUT }}
                  className="fixed inset-0 z-50 bg-[rgba(9,10,12,0.36)] backdrop-blur-[2px]"
                />
              </RDialog.Overlay>
              <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center p-4">
                <RDialog.Content asChild forceMount aria-describedby={description ? undefined : undefined} onCloseAutoFocus={onCloseAutoFocus}>
                  <motion.div
                    initial={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
                    transition={{ duration: DUR.base, ease: EASE_OUT }}
                    style={{ width }}
                    className="pointer-events-auto max-h-[90vh] w-full overflow-y-auto rounded-[10px] border border-border bg-surface p-5 shadow-[var(--shadow-pop)] focus:outline-none"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <RDialog.Title className="text-[16px] leading-6 font-semibold text-text">{title}</RDialog.Title>
                        {description ? (
                          <RDialog.Description className="mt-1 text-[13px] leading-5 text-soft">
                            {description}
                          </RDialog.Description>
                        ) : null}
                      </div>
                      <RDialog.Close
                        aria-label="Close dialog"
                        className="-mr-1 -mt-1 grid size-7 shrink-0 place-items-center rounded-[6px] text-faint transition-colors duration-[var(--dur-fast)] hover:bg-surface-2 hover:text-text"
                      >
                        <X aria-hidden className="size-4" strokeWidth={1.5} />
                      </RDialog.Close>
                    </div>
                    {children ? <div className="mt-4">{children}</div> : null}
                    {footer ? <div className="mt-5 flex justify-end gap-2">{footer}</div> : null}
                  </motion.div>
                </RDialog.Content>
              </div>
            </>
          ) : null}
        </AnimatePresence>
      </RDialog.Portal>
    </RDialog.Root>
  )
}

/* ============================ Popover ============================ */

export function Popover({
  trigger,
  children,
  align = 'end',
  className,
  ariaLabel,
}: {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: 'start' | 'center' | 'end'
  className?: string
  ariaLabel: string
}) {
  const reduce = useReducedMotion()
  return (
    <RPopover.Root>
      <RPopover.Trigger asChild aria-label={ariaLabel}>
        {trigger}
      </RPopover.Trigger>
      <RPopover.Portal>
        <RPopover.Content
          align={align}
          sideOffset={6}
          className={cn('z-50 outline-none', className)}
          asChild
        >
          <motion.div
            initial={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: DUR.base, ease: EASE_OUT }}
            style={{ transformOrigin: 'var(--radix-popover-content-transform-origin)' }}
          >
            {children}
          </motion.div>
        </RPopover.Content>
      </RPopover.Portal>
    </RPopover.Root>
  )
}

/* ============================ Dropdown menu ============================ */

export function DropdownMenu({
  trigger,
  children,
  align = 'end',
}: {
  trigger: React.ReactNode
  children: React.ReactNode
  align?: 'start' | 'center' | 'end'
}) {
  const reduce = useReducedMotion()
  return (
    <RMenu.Root>
      <RMenu.Trigger asChild>{trigger}</RMenu.Trigger>
      <RMenu.Portal>
        <RMenu.Content
          align={align}
          sideOffset={6}
          asChild
          className="z-50 outline-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: DUR.base, ease: EASE_OUT }}
            style={{ transformOrigin: 'var(--radix-dropdown-menu-content-transform-origin)' }}
            className="min-w-[220px] rounded-[10px] border border-border bg-surface p-1 shadow-[var(--shadow-pop)]"
          >
            {children}
          </motion.div>
        </RMenu.Content>
      </RMenu.Portal>
    </RMenu.Root>
  )
}

export const Menu = {
  Item: React.forwardRef<
    HTMLDivElement,
    React.ComponentPropsWithoutRef<typeof RMenu.Item> & { destructive?: boolean }
  >(function MenuItem({ className, destructive, ...props }, ref) {
    return (
      <RMenu.Item
        ref={ref}
        className={cn(
          'flex h-8 cursor-default select-none items-center gap-2 rounded-[6px] px-2 text-[13px] text-text outline-none',
          'data-[highlighted]:bg-surface-2 data-[disabled]:opacity-50',
          destructive && 'text-danger data-[highlighted]:bg-[var(--danger-tint)]',
          className,
        )}
        {...props}
      />
    )
  }),
  Label: ({ children }: { children: React.ReactNode }) => (
    <RMenu.Label className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
      {children}
    </RMenu.Label>
  ),
  Separator: () => <RMenu.Separator className="my-1 h-px bg-border" />,
}

/* ============================ Tooltip ============================ */

export function Tooltip({
  children,
  content,
  side = 'top',
}: {
  children: React.ReactNode
  content: React.ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
}) {
  const reduce = useReducedMotion()
  return (
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal>
        <RTooltip.Content
          side={side}
          sideOffset={6}
          asChild
          className="z-50 outline-none"
        >
          <motion.div
            initial={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: DUR.base, ease: EASE_OUT }}
            style={{ transformOrigin: 'var(--radix-tooltip-content-transform-origin)' }}
            className="rounded-[6px] border border-border bg-surface px-2 py-1 text-[12px] text-text shadow-[var(--shadow-pop)]"
          >
            {content}
          </motion.div>
        </RTooltip.Content>
      </RTooltip.Portal>
    </RTooltip.Root>
  )
}

export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <RTooltip.Provider delayDuration={350}>{children}</RTooltip.Provider>
}
