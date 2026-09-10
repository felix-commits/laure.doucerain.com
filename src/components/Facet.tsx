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
        <span>{name}</span>
        {active && active.length > 0 && (
          <span className="text-[10px] text-[var(--color-text-secondary)] font-normal">
            ({active.length})
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(labels).map(([key, label]) => {
          const isOn = active?.includes(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              aria-pressed={isOn}
              className={`px-2.5 py-1 text-xs rounded transition-all select-none text-left cursor-pointer border ${
                isOn
                  ? 'bg-[var(--color-text-primary)] text-[var(--color-bg)] border-[var(--color-text-primary)] font-medium shadow-sm'
                  : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)] hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]'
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
