import type { CollectionEntry } from 'astro:content'

export type PhotoIndex = {
  byPeriod: Record<string, Set<string>>
  byLocation: Record<string, Set<string>>
  bySubject: Record<string, Set<string>>
  byTechnique: Record<string, Set<string>>
  byFormat: Record<string, Set<string>>
  allIds: Set<string>
}

export function buildPhotoIndex(photos: CollectionEntry<'photos'>[]): PhotoIndex {
  const byPeriod: PhotoIndex['byPeriod'] = Object.create(null)
  const byLocation: PhotoIndex['byLocation'] = Object.create(null)
  const bySubject: PhotoIndex['bySubject'] = Object.create(null)
  const byTechnique: PhotoIndex['byTechnique'] = Object.create(null)
  const byFormat: PhotoIndex['byFormat'] = Object.create(null)
  const allIds = new Set<string>()

  const ensure = (bucket: Record<string, Set<string>>, key?: string) => {
    if (!key) return undefined
    if (!bucket[key]) bucket[key] = new Set<string>()
    return bucket[key]
  }

  for (const p of photos) {
    if (!p?.id) continue
    allIds.add(p.id)

    ensure(byPeriod, p.data.periods)?.add(p.id)
    ensure(byLocation, p.data.locations)?.add(p.id)
    ensure(byFormat, p.data.formats)?.add(p.id)

    if (Array.isArray(p.data.subjects)) {
      for (const s of p.data.subjects) ensure(bySubject, s)?.add(p.id)
    }
    if (Array.isArray(p.data.techniques)) {
      for (const t of p.data.techniques) ensure(byTechnique, t)?.add(p.id)
    }
  }

  return { byPeriod, byLocation, bySubject, byTechnique, byFormat, allIds }
}

export type ActiveFilters = {
  periods?: string[]
  locations?: string[]
  subjects?: string[]
  techniques?: string[]
  formats?: string[]
  q?: string
}

export function applyFilters(
  index: PhotoIndex,
  photosById: Map<string, CollectionEntry<'photos'>>,
  filters: ActiveFilters
): string[] {
  let current = new Set<string>(index.allIds)

  const intersectWith = (sets: Set<string>[]) => {
    if (!sets.length) return
    const union = new Set<string>()
    for (const s of sets) for (const id of s) union.add(id)
    for (const id of Array.from(current)) if (!union.has(id)) current.delete(id)
  }

  if (filters.periods?.length) intersectWith(filters.periods.map(k => index.byPeriod[k] ?? new Set()))
  if (filters.locations?.length) intersectWith(filters.locations.map(k => index.byLocation[k] ?? new Set()))
  if (filters.subjects?.length) intersectWith(filters.subjects.map(k => index.bySubject[k] ?? new Set()))
  if (filters.techniques?.length) intersectWith(filters.techniques.map(k => index.byTechnique[k] ?? new Set()))
  if (filters.formats?.length) intersectWith(filters.formats.map(k => index.byFormat[k] ?? new Set()))

  if (filters.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase()
    for (const id of Array.from(current)) {
      const rec = photosById.get(id)
      const text = `${rec?.data.comment ?? ''}`.toLowerCase()
      if (!text.includes(q)) current.delete(id)
    }
  }

  return Array.from(current)
}
