import { useId } from 'react'
import type { FacetKey } from '../lib/facets'

type FacetProps = {
  name: string
  facetKey: FacetKey
  labels: Readonly<Record<string, string>>
  active?: string[]
  onChange: (facet: FacetKey, values?: string[]) => void
}

export default function Facet({ name, facetKey, labels, active, onChange }: FacetProps) {
  const headingId = useId()

  const toggle = (key: string) => {
    const next = new Set(active ?? [])
    if (next.has(key)) next.delete(key)
    else next.add(key)
    const values = Array.from(next)
    onChange(facetKey, values.length ? values : undefined)
  }

  return (
    <div className="space-y-1.5" role="group" aria-labelledby={headingId}>
      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--color-text-muted)]">
        <span id={headingId} className="font-bold text-[var(--color-text-primary)]">
          {name}
        </span>
        {active && active.length > 0 && (
          <span className="text-[10px] text-[var(--color-text-secondary)] font-normal">({active.length})</span>
        )}
      </div>
      <div className="flex flex-wrap gap-x-2.5 gap-y-1 items-baseline">
        {Object.entries(labels).map(([key, label]) => {
          const isOn = Boolean(active?.includes(key))
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              aria-pressed={isOn}
              className={`text-xs font-mono transition-colors select-none text-left cursor-pointer bg-transparent p-0 border-0 ${
                isOn
                  ? 'text-[var(--color-text-primary)] underline decoration-2 underline-offset-2'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:underline'
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>
    </div>
  )
}
