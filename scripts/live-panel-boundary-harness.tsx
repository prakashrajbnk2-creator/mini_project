import * as React from 'react'
import { createRoot } from 'react-dom/client'
import { LivePanelBoundary } from '../src/components/console/LivePanelBoundary'

export function mountBoundaryProbe(container: HTMLElement) {
  function CrashingPanel(): React.ReactNode {
    throw new Error('simulated live panel fault')
  }
  const root = createRoot(container)
  root.render(
    <>
      <LivePanelBoundary>
        <CrashingPanel />
      </LivePanelBoundary>
      <button type="button">Dispatch</button>
    </>,
  )
  return root
}
