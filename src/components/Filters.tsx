import * as React from 'react'
import { X } from 'lucide-react'
import type { ActiveFilters } from '../utils/photoIndex'
import Facet from './Facet'

export type FacetKey = 'periods' | 'locations' | 'subjects' | 'techniques' | 'formats'

type EnumLabels = Record<FacetKey, Record<string, string>>

type FiltersProps = {
  filters: ActiveFilters
  setFilters: React.Dispatch<React.SetStateAction<ActiveFilters>>
  labels: EnumLabels
}

export default function Filters({ filters, setFilters, labels }: FiltersProps) {
  const updateFacet = React.useCallback(
    (facet: FacetKey, values?: string[]) => {
      setFilters(f => ({
        ...f,
        [facet]: values && values.length ? values : undefined,
      }))
    },
    [setFilters]
  )

  const updateQuery = React.useCallback(
    (q: string) => {
      setFilters(f => ({
        ...f,
        q: q.trim() ? q : undefined,
      }))
    },
    [setFilters]
  )

  const clearAll = React.useCallback(() => {
    setFilters({})
  }, [setFilters])

  const totalActiveFilters = React.useMemo(() => {
    let count = 0
    if (filters.periods?.length) count += filters.periods.length
    if (filters.locations?.length) count += filters.locations.length
    if (filters.subjects?.length) count += filters.subjects.length
    if (filters.techniques?.length) count += filters.techniques.length
    if (filters.formats?.length) count += filters.formats.length
    if (filters.q) count += 1
    return count
  }, [filters])

  return (
    <div className="flex flex-col h-full w-full gap-5">
      {/* Search Input */}
      <div className="relative">
        <input
          type="search"
          placeholder="recherche par mot-clé..."
          className="w-full bg-transparent text-[var(--color-text-primary)] placeholder-[var(--color-text-placeholder)] border border-[var(--color-border)] hover:border-[var(--color-border-strong)] focus:border-[var(--color-text-primary)] focus:outline-none rounded-lg px-3 py-2 text-xs font-mono transition-colors"
          value={filters.q ?? ''}
          onChange={e => updateQuery(e.target.value)}
        />
        {filters.q && (
          <button
            type="button"
            onClick={() => updateQuery('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] cursor-pointer bg-transparent border-0 p-0"
            aria-label="Effacer la recherche"
            title="Effacer la recherche"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter Facets */}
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

      {/* Action footer */}
      {totalActiveFilters > 0 && (
        <div className="pt-2 border-t border-[var(--color-border)] flex items-center justify-between mt-auto">
          <span className="text-[11px] font-mono text-[var(--color-text-muted)]">
            {totalActiveFilters} filtre{totalActiveFilters > 1 ? 's' : ''} actif{totalActiveFilters > 1 ? 's' : ''}
          </span>
          <button
            className="text-xs font-mono lowercase text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:underline hover:font-bold cursor-pointer bg-transparent border-0 p-0"
            onClick={clearAll}
          >
            réinitialiser
          </button>
        </div>
      )}
    </div>
  )
}
