import * as React from 'react'
import { BookOpen, ShieldAlert, ShieldCheck } from 'lucide-react'
import { api } from '../lib/api'
import { useAsync } from '../hooks/useAsync'
import { LEVELS, LEVEL_META } from '../lib/levels'
import type { IndiaProtocolRule, Level, Rule } from '../lib/types'
import { Button } from '../components/ui/Button'
import { SegmentedControl, Select } from '../components/ui/Controls'
import { LevelTag } from '../components/ui/Pills'
import { Card, CardHeader, EmptyState, Skeleton } from '../components/ui/Primitives'
import { RuleSheet } from '../components/console/RuleSheet'
import { IndiaProtocolRuleSheet } from '../components/console/IndiaProtocolRuleSheet'

type LevelFilter = 'all' | Level
type Collection = 'published' | 'india-draft'

const LEVEL_OPTIONS: { value: LevelFilter; label: string }[] = [
  { value: 'all', label: 'All levels' },
  ...[...LEVELS].reverse().map((l) => ({ value: l as LevelFilter, label: `${l} ${LEVEL_META[l].word}` })),
]

/** Published demo rules and the separate, non-operational India draft collection. */
export default function KnowledgeBase() {
  const [nonce, setNonce] = React.useState(0)
  const [collection, setCollection] = React.useState<Collection>('published')
  const [complaint, setComplaint] = React.useState('all')
  const [level, setLevel] = React.useState<LevelFilter>('all')
  const [openId, setOpenId] = React.useState<string | null>(null)
  const state = useAsync(
    () => collection === 'india-draft' ? api.getIndiaDraftRules() : api.getRules('published'),
    [nonce, collection],
  )

  const rules = state.data ?? []
  const complaints = [...new Set(rules.map((r) => r.complaint))].sort()
  const filtered = rules.filter(
    (r) => (complaint === 'all' || r.complaint === complaint) && (level === 'all' || r.level === level),
  )
  const versions = [...new Set(rules.map((r) => r.version))]
  const reviewed = rules.filter((r) => r.reviewed_by).length
  const open = rules.find((r) => r.rule_id === openId) ?? null
  const isIndiaDraft = collection === 'india-draft'
  const collectionTitle = isIndiaDraft ? 'India protocol draft' : 'Published rules'

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[30px] leading-[36px] font-semibold tracking-[-0.02em] text-text">Knowledge base</h1>
          {state.status === 'ready' ? (
            <p data-num className="mt-1 font-mono text-[12px] text-soft">
              {isIndiaDraft ? 'India · ' : ''}KB {versions.length === 1 ? versions[0] : versions.length ? 'mixed versions' : 'none'} · {rules.length} rules · {complaints.length}{' '}
              complaints · {reviewed} clinician-reviewed
            </p>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            label="Knowledge base collection"
            value={collection}
            onChange={(value) => {
              setCollection(value)
              setComplaint('all')
              setLevel('all')
              setOpenId(null)
            }}
            options={[
              { value: 'published', label: api.indiaDraftDataAvailable ? 'Published' : 'Demo rules' },
              { value: 'india-draft', label: 'India draft' },
            ]}
          />
          <Select
            label="Complaint"
            value={complaint}
            onChange={setComplaint}
            options={[{ value: 'all', label: 'All complaints' }, ...complaints.map((c) => ({ value: c, label: c }))]}
          />
          <Select label="Level" value={level} onChange={setLevel} options={LEVEL_OPTIONS} />
        </div>
      </div>

      {isIndiaDraft ? (
        <div className="mt-4 flex items-start gap-3 rounded-[10px] border border-[var(--warn-line)] bg-[var(--warn-tint)] p-4 text-[12px] leading-relaxed text-warn shadow-sm">
          <ShieldAlert aria-hidden className="mt-0.5 size-4 shrink-0 text-warn" />
          <div>
            <p className="font-semibold text-text">Non-Operational Draft Material</p>
            <p className="mt-0.5 text-warn">
              These rules are review-only drafts and have not been authorized for live triage or dispatch operations. Source reuse terms are unconfirmed.
            </p>
          </div>
        </div>
      ) : null}

      <Card className="mt-5 overflow-hidden">
        <CardHeader
          icon={<BookOpen />}
          title={collectionTitle}
          aside={
            state.status === 'ready' ? (
              <span data-num className="font-mono text-[12px] text-faint">
                {filtered.length === rules.length ? rules.length : `${filtered.length} of ${rules.length}`}
              </span>
            ) : null
          }
        />
        {state.status === 'loading' ? (
          <div className="space-y-2 p-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-[40px]" />
            ))}
          </div>
        ) : state.status === 'error' ? (
          <EmptyState
            title="Rules did not load"
            body="The knowledge base could not be read."
            action={
              <Button size="sm" variant="secondary" onClick={() => setNonce((n) => n + 1)}>
                Retry
              </Button>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={isIndiaDraft && !api.indiaDraftDataAvailable ? 'Connect the backend to view the India draft' : 'No rules match'}
            body={isIndiaDraft && !api.indiaDraftDataAvailable
              ? 'Mock mode keeps the demo knowledge base separate. Set VITE_USE_MOCK=false and VITE_API_BASE, then start the backend to load the India protocol draft.'
              : isIndiaDraft
                ? 'The backend returned no India draft rules.'
                : 'No published rule has this complaint and level.'}
            action={isIndiaDraft && !api.indiaDraftDataAvailable ? undefined : (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setComplaint('all')
                  setLevel('all')
                }}
              >
                Reset filters
              </Button>
            )}
          />
        ) : (
          <div className="overflow-x-auto quiet-scroll">
            <table className="w-full min-w-[760px] border-collapse text-left">
              <caption className="sr-only">{collectionTitle}</caption>
              <thead>
                <tr className="border-b border-border bg-surface-2/60">
                  {['Rule', 'Complaint', 'Level', 'Title', 'Reviewed by', 'Version'].map((h) => (
                    <th key={h} scope="col" className="h-9 px-4 text-[11px] font-semibold uppercase tracking-[0.06em] text-faint">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((r) => (
                  <tr
                    key={r.rule_id}
                    onClick={() => setOpenId(r.rule_id)}
                    className="group h-[48px] cursor-pointer border-t border-border transition-colors duration-[var(--dur-fast)] hover:bg-[color-mix(in_srgb,var(--text)_3%,var(--surface))]"
                  >
                    <td className="px-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenId(r.rule_id)
                        }}
                        className="rounded-[4px] font-mono text-[12.5px] font-semibold text-text transition-colors group-hover:text-accent hover:underline hover:underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                      >
                        {r.rule_id}
                      </button>
                    </td>
                    <td className="px-4 text-[13px] text-soft">{r.complaint}</td>
                    <td className="px-4">
                      <LevelTag level={r.level} />
                    </td>
                    <td className="px-4 text-[13px] font-medium text-text">{r.title}</td>
                    <td className="px-4 text-[12px]">
                      {r.reviewed_by ? (
                        <span className="inline-flex h-[22px] items-center gap-1.5 rounded-[999px] border border-[var(--ok-line)] bg-[var(--ok-tint)] px-2 font-medium text-ok">
                          <ShieldCheck aria-hidden className="size-3.5" strokeWidth={1.5} />
                          {r.reviewed_by}
                        </span>
                      ) : (
                        <span className="inline-flex h-[22px] items-center gap-1.5 rounded-[999px] border border-[var(--warn-line)] bg-[var(--warn-tint)] px-2 font-medium text-warn">
                          <ShieldAlert aria-hidden className="size-3.5" strokeWidth={1.5} />
                          Not clinically validated
                        </span>
                      )}
                    </td>
                    <td className="px-4 font-mono text-[12px] text-faint">{r.version}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {open && isIndiaProtocolRule(open) ? (
          <IndiaProtocolRuleSheet
            rule={open}
            open
            onOpenChange={(value) => {
              if (!value) setOpenId(null)
            }}
          />
      ) : open ? (
        <RuleSheet
          rule={open}
          open
          onOpenChange={(v) => {
            if (!v) setOpenId(null)
          }}
        />
      ) : null}
    </div>
  )
}

function isIndiaProtocolRule(rule: Rule | IndiaProtocolRule): rule is IndiaProtocolRule {
  return (rule as IndiaProtocolRule).is_india_protocol === true
}
