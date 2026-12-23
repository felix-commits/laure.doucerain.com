import { FACET_KEYS, FACET_VALUE_SETS, type ActiveFilters, type FacetKey } from './facets'

export const FILTER_STORAGE_KEY = 'photo_grid_filters'
const MAX_QUERY_LENGTH = 200

export type ParsedSearchFilters = {
  filters: ActiveFilters
  hasFilterParams: boolean
}

type ReadableStorage = Pick<Storage, 'getItem'>

function sanitizeQuery(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined

  const cleaned = Array.from(value, (character) => {
    const code = character.charCodeAt(0)
    return code <= 31 || code === 127 ? ' ' : character
  })
    .join('')
    .trim()
    .slice(0, MAX_QUERY_LENGTH)

  return cleaned || undefined
}

function sanitizeFacetValues(key: FacetKey, values: readonly unknown[]): string[] {
  const allowed = FACET_VALUE_SETS[key]
  const cleaned: string[] = []

  for (const value of values) {
    if (typeof value !== 'string') continue
    const trimmed = value.trim()
    if (allowed.has(trimmed) && !cleaned.includes(trimmed)) {
      cleaned.push(trimmed)
    }
  }

  return cleaned
}

export function parseFiltersFromSearch(search: string): ParsedSearchFilters {
  const params = new URLSearchParams(search)
  const filters: ActiveFilters = {}
  let hasFilterParams = params.has('q')

  const query = sanitizeQuery(params.get('q'))
  if (query) filters.q = query

  for (const key of FACET_KEYS) {
    if (!params.has(key)) continue
    hasFilterParams = true

    const raw = params.get(key) ?? ''
    const values = sanitizeFacetValues(key, raw.split(','))
    if (values.length) filters[key] = values
  }

  return { filters, hasFilterParams }
}

export function parseStoredFilters(raw: string | null): ActiveFilters {
  if (!raw) return {}

  try {
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}

    const record = parsed as Record<string, unknown>
    const filters: ActiveFilters = {}
    const query = sanitizeQuery(record.q)
    if (query) filters.q = query

    for (const key of FACET_KEYS) {
      const value = record[key]
      if (!Array.isArray(value)) continue
      const values = sanitizeFacetValues(key, value)
      if (values.length) filters[key] = values
    }

    return filters
  } catch {
    return {}
  }
}

export function restoreInitialFilters(search: string, storage: ReadableStorage | null): ActiveFilters {
  const fromUrl = parseFiltersFromSearch(search)
  if (fromUrl.hasFilterParams) return fromUrl.filters

  if (!storage) return {}

  try {
    return parseStoredFilters(storage.getItem(FILTER_STORAGE_KEY))
  } catch {
    return {}
  }
}

export function serializeFiltersToSearch(filters: ActiveFilters): string {
  const params = new URLSearchParams()
  const query = sanitizeQuery(filters.q)
  if (query) params.set('q', query)

  for (const key of FACET_KEYS) {
    const values = filters[key]
    if (values?.length) params.set(key, values.join(','))
  }

  return params.toString()
}

export function hasActiveFilters(filters: ActiveFilters): boolean {
  return Boolean(filters.q?.trim() || FACET_KEYS.some((key) => filters[key]?.length))
}
