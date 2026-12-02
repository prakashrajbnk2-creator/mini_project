import * as React from 'react'

type State<T> =
  | { status: 'loading'; data: null; error: null }
  | { status: 'ready'; data: T; error: null }
  | { status: 'error'; data: null; error: string }

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [state, setState] = React.useState<State<T>>({ status: 'loading', data: null, error: null })

  React.useEffect(() => {
    let cancelled = false
    setState({ status: 'loading', data: null, error: null })
    fn()
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data, error: null })
      })
      .catch((e: unknown) => {
        if (!cancelled)
          setState({ status: 'error', data: null, error: e instanceof Error ? e.message : 'Could not load data.' })
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return state
}
