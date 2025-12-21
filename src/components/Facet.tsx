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
    <div>
      <div className="mb-2 font-mono text-sm font-semibold">{name}</div>
      <div className="flex flex-wrap gap-2">
        {Object.entries(labels).map(([key, label]) => {
          const isOn = active?.includes(key)
          return (
            <button
              key={key}
              type="button"
              onClick={() => toggle(key)}
              className={`px-3 py-1 font-mono rounded-lg border text-xs transition ${
                isOn ? 'bg-black text-white border-black' : 'bg-white hover:bg-gray-100'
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
