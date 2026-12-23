import * as React from 'react'
import { X } from 'lucide-react'
import { FACET_KEYS, type ActiveFilters, type FacetKey, type FacetLabels } from '../lib/facets'
import Facet from './Facet'

type FiltersProps = {
  filters: ActiveFilters
  setFilters: React.Dispatch<React.SetStateAction<ActiveFilters>>
  labels: FacetLabels
  idPrefix: string
}

export default function Filters({ filters, setFilters, labels, idPrefix }: FiltersProps) {
  const searchId = `${idPrefix}-photo-search`

  const updateFacet = React.useCallback(
    (facet: FacetKey, values?: string[]) => {
      setFilters((current) => ({
        ...current,
        [facet]: values && values.length ? values : undefined,
      }))
    },
    [setFilters]
  )

  const updateQuery = React.useCallback(
    (query: string) => {
      setFilters((current) => ({
        ...current,
        q: query.trim() ? query : undefined,
      }))
    },
    [setFilters]
  )

  const clearAll = React.useCallback(() => {
    setFilters({})
  }, [setFilters])

  const totalActiveFilters = React.useMemo(() => {
    let count = 0
    for (const key of FACET_KEYS) count += filters[key]?.length ?? 0
    if (filters.q?.trim()) count += 1
    return count
  }, [filters])

  return (
    <div className="flex flex-col h-full w-full gap-5">
      <div className="relative">
        <label htmlFor={searchId} className="sr-only">
          Recherche par mot-clé dans les commentaires
        </label>
        <input
          id={searchId}
          data-autofocus
          type="search"
          placeholder="recherche par mot-clé..."
          autoComplete="off"
          className="w-full bg-transparent text-[var(--color-text-primary)] placeholder-[var(--color-text-placeholder)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] focus:border-[var(--color-text-primary)] rounded px-3 py-2 text-xs font-mono transition-colors"
          value={filters.q ?? ''}
          onChange={(event) => updateQuery(event.target.value)}
        />
        {filters.q && (
          <button
            type="button"
            onClick={() => updateQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer bg-transparent border-0 p-0"
            aria-label="Effacer la recherche"
            title="Effacer la recherche"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex flex-col gap-4 overflow-y-auto pr-1">
        <Facet
          name="Période"
          facetKey="periods"
          labels={labels.periods}
          active={filters.periods}
          onChange={updateFacet}
        />
        <Facet
          name="Lieu"
          facetKey="locations"
          labels={labels.locations}
          active={filters.locations}
          onChange={updateFacet}
        />
        <Facet
          name="Sujet"
          facetKey="subjects"
          labels={labels.subjects}
          active={filters.subjects}
          onChange={updateFacet}
        />
        <Facet
          name="Technique"
          facetKey="techniques"
          labels={labels.techniques}
          active={filters.techniques}
          onChange={updateFacet}
        />
        <Facet
          name="Format"
          facetKey="formats"
          labels={labels.formats}
          active={filters.formats}
          onChange={updateFacet}
        />
      </div>

      {totalActiveFilters > 0 && (
        <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between mt-auto">
          <span className="text-[11px] font-mono text-[var(--color-text-muted)]">
            {totalActiveFilters} filtre{totalActiveFilters > 1 ? 's' : ''} actif{totalActiveFilters > 1 ? 's' : ''}
          </span>
          <button
            type="button"
            className="text-xs font-mono lowercase text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:underline cursor-pointer bg-transparent border-0 p-0"
            onClick={clearAll}
          >
            réinitialiser
          </button>
        </div>
      )}
    </div>
  )
}
