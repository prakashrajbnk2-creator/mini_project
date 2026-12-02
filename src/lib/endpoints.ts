/**
 * Endpoint map. One place to change paths when the backend lands.
 * Every path here is documented in INTEGRATION.md.
 */
export const EP = {
  session: '/session',
  teamPresence: '/team/presence',
  presenceHeartbeat: '/presence/heartbeat',
  myPresence: '/presence/me',
  calls: (q?: { status?: string }) => {
    const p = new URLSearchParams()
    if (q?.status && q.status !== 'all') p.set('status', q.status)
    const s = p.toString()
    return `/calls${s ? `?${s}` : ''}`
  },
  call: (id: string) => `/calls/${id}`,
  callStream: (id: string) => `/calls/${id}/stream`,
  suggestions: (id: string) => `/calls/${id}/suggestions`,
  decision: (id: string) => `/calls/${id}/decisions`,
  endCall: (id: string) => `/calls/${id}/end`,
  answerCall: (id: string) => `/calls/${id}/answer`,
  rules: (state: 'draft' | 'published' | 'all') => `/kb/rules?state=${state}`,
  rule: (ruleId: string) => `/kb/rules/${ruleId}`,
  costs: '/costs',
  evaluation: (q?: { split?: string; noise?: string }) => {
    const p = new URLSearchParams()
    if (q?.split) p.set('split', q.split)
    if (q?.noise) p.set('noise', q.noise)
    const s = p.toString()
    return `/evaluation/summary${s ? `?${s}` : ''}`
  },
  riskCoverage: (system: string) => `/evaluation/risk-coverage?system=${system}`,
  caseComparison: '/evaluation/cases',
  reviewQueue: '/review/queue',
  reviewExport: '/review/export',
  fieldCalls: '/field/calls',
  fieldReview: (id: string) => `/field/calls/${id}/review`,
} as const
