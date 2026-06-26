import * as React from 'react'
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

  return (
    <div className="space-y-4 grid md:flex-col">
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
      <Facet name="Format" facetKey="formats" labels={labels.formats} active={filters.formats} onChange={updateFacet} />

      <div className="my-2 flex flex-col gap-2">
        <input
          type="search"
          placeholder="Rechercher dans les commentaires..."
          className="w-full font-mono text-sm rounded-lg border px-3 py-2 theme-control theme-focus-ring"
          value={filters.q ?? ''}
          onChange={e => updateQuery(e.target.value)}
        />
        <button className="font-mono text-xs rounded-lg px-3 py-2 theme-button-secondary theme-focus-ring" onClick={clearAll}>
          Réinitialiser
        </button>
      </div>
    </div>
  )
}
