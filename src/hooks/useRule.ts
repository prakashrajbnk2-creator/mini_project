import * as React from 'react'
import { api } from '../lib/api'
import type { Rule } from '../lib/types'

const cache = new Map<string, Rule | null>()

/** The KB rule for an ID. `undefined` while loading, `null` when there is none. */
export function useRule(ruleId: string | null | undefined): Rule | null | undefined {
  const [, bump] = React.useState(0)

  React.useEffect(() => {
    if (!ruleId || cache.has(ruleId)) return
    let cancelled = false
    api
      .getRule(ruleId)
      .then((r) => cache.set(ruleId, r ?? null))
      .catch(() => cache.set(ruleId, null))
      .finally(() => {
        if (!cancelled) bump((n) => n + 1)
      })
    return () => {
      cancelled = true
    }
  }, [ruleId])

  if (!ruleId) return null
  return cache.has(ruleId) ? cache.get(ruleId) : undefined
}
