import { FACET_KEYS, type ActiveFilters, type FacetKey } from './facets'
import type { GalleryImage } from './media'

export type GalleryPhotoFacets = {
  periods: string | null
  locations: string | null
  subjects: readonly string[]
  techniques: readonly string[]
  formats: string | null
}

export type GalleryPhoto = {
  id: string
  href: string
  search: string
  facets: GalleryPhotoFacets
  image: GalleryImage | null
}

export function normalizeSearchText(comment: string | undefined | null): string {
  return (comment ?? '').toLowerCase()
}

function hasSelectedFacetValue(photo: GalleryPhoto, key: FacetKey, selected: readonly string[]): boolean {
  const values = photo.facets[key]

  if (typeof values === 'string') {
    return selected.includes(values)
  }

  if (!values) return false
  return values.some((value) => selected.includes(value))
}

/**
 * Values inside one facet are OR-ed; different facets are AND-ed. Search is a
 * case-insensitive substring match over the pre-normalized comment text.
 */
export function filterGalleryPhotos(photos: readonly GalleryPhoto[], filters: ActiveFilters): GalleryPhoto[] {
  const query = (filters.q ?? '').trim().toLowerCase()

  return photos.filter((photo) => {
    for (const key of FACET_KEYS) {
      const selected = filters[key]
      if (selected?.length && !hasSelectedFacetValue(photo, key, selected)) {
        return false
      }
    }

    return !query || photo.search.includes(query)
  })
}

export function stablePhotoHash(id: string): number {
  let hash = 0x811c9dc5
  for (let index = 0; index < id.length; index += 1) {
    hash ^= id.charCodeAt(index)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

export function orderPhotosDeterministically<T extends { id: string }>(photos: readonly T[]): T[] {
  return [...photos].sort((left, right) => {
    const byHash = stablePhotoHash(left.id) - stablePhotoHash(right.id)
    return byHash !== 0 ? byHash : left.id.localeCompare(right.id, 'fr')
  })
}
