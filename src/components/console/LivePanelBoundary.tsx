import * as React from 'react'

interface State {
  failed: boolean
}

/** Keeps a rendering fault in the live tools from taking down the decision controls. */
export class LivePanelBoundary extends React.Component<React.PropsWithChildren, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <p role="alert" className="rounded-[10px] border border-border bg-surface px-3.5 py-3 text-[13px] leading-5 text-soft">
          The live panel could not be displayed. The decision controls remain available.
        </p>
      )
    }
    return this.props.children
  }
}
