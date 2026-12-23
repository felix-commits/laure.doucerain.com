import { describe, expect, it } from 'vitest'
import {
  FILTER_STORAGE_KEY,
  hasActiveFilters,
  parseFiltersFromSearch,
  parseStoredFilters,
  restoreInitialFilters,
  serializeFiltersToSearch,
} from '../../src/lib/filterState'

function memoryStorage(value: string | null): Pick<Storage, 'getItem'> {
  return { getItem: (key) => (key === FILTER_STORAGE_KEY ? value : null) }
}

describe('filter state validation', () => {
  it('parses valid URL facets and query, trimming and de-duplicating values', () => {
    expect(parseFiltersFromSearch('?q=%20Nil%20&periods=earlyWorks,late90s,earlyWorks&locations=inconnu')).toEqual({
      hasFilterParams: true,
      filters: { q: 'Nil', periods: ['earlyWorks', 'late90s'] },
    })
  })

  it('does not fall back to session state when a filter parameter is present but invalid', () => {
    const stored = JSON.stringify({ periods: ['maturity'] })
    expect(restoreInitialFilters('?periods=inconnu', memoryStorage(stored))).toEqual({})
  })

  it('restores validated session values when the URL has no filters', () => {
    const stored = JSON.stringify({
      q: '  paysage ',
      periods: ['maturity', 'inconnu', 'maturity'],
      locations: ['travels', 42],
      formats: 'lg',
      extra: 'ignored',
    })
    expect(restoreInitialFilters('', memoryStorage(stored))).toEqual({
      q: 'paysage',
      periods: ['maturity'],
      locations: ['travels'],
    })
  })

  it('rejects malformed stored JSON, arrays and non-object values', () => {
    expect(parseStoredFilters('{bad')).toEqual({})
    expect(parseStoredFilters('[]')).toEqual({})
    expect(parseStoredFilters('null')).toEqual({})
    expect(parseStoredFilters('"text"')).toEqual({})
  })

  it('caps query length and strips control characters', () => {
    const parsed = parseFiltersFromSearch(`?q=${encodeURIComponent(`a\u0000b${'x'.repeat(400)}`)}`)
    expect(parsed.filters.q?.length).toBe(200)
    expect(parsed.filters.q).not.toContain('\u0000')
  })

  it('round-trips through URL query serialization', () => {
    const filters = { q: 'mer & sel', periods: ['late90s'], subjects: ['people', 'landscapes'] }
    const query = serializeFiltersToSearch(filters)
    expect(parseFiltersFromSearch(`?${query}`).filters).toEqual(filters)
    expect(hasActiveFilters(filters)).toBe(true)
    expect(hasActiveFilters({})).toBe(false)
  })
})
