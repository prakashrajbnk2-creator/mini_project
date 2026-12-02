import { Spinner } from './Button'

/** Small inline busy note used alongside skeletons. */
export function SectionBusy({ label }: { label: string }) {
  return (
    <p className="flex items-center gap-2 text-[12px] text-faint" role="status">
      <Spinner className="size-3.5" />
      {label}
    </p>
  )
}
