import type { FacetKey } from './Filters'

type FacetProps = {
  name: string
  facetKey: FacetKey
  labels: Record<string, string>
  active?: string[]
  onChange: (facet: FacetKey, values?: string[]) => void
}

export default function Facet({ name, facetKey, labels, active, onChange }: FacetProps) {
  const toggle = (key: string) => {
    const set = new Set(active ?? [])
    if (set.has(key)) set.delete(key)
    else set.add(key)
    const next = Array.from(set)
    onChange(facetKey, next.length ? next : undefined)
  }

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[var(--color-text-muted)]">
        <span className="font-bold text-[var(--color-text-primary)]">{name}</span>
        {active && active.length > 0 && (
          <span className="text-[10px] text-[var(--color-text-secondary)] font-normal">
            ({active.length})
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-x-2.5 gap-y-1 items-baseline">
        {Object.entries(labels).map(([key, label]) => {
          const isOn = active?.includes(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              aria-pressed={isOn}
              className={`text-xs font-mono transition-colors select-none text-left cursor-pointer bg-transparent p-0 border-0 ${
                isOn
                  ? 'text-[var(--color-text-primary)] font-bold underline'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:underline hover:font-bold'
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
