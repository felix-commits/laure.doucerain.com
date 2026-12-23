import { describe, expect, it } from 'vitest'
import { filterGalleryPhotos, orderPhotosDeterministically, type GalleryPhoto } from '../../src/lib/gallery'

function photo(id: string, overrides: Partial<GalleryPhoto> = {}): GalleryPhoto {
  return {
    id,
    href: `/${id}`,
    search: `commentaire ${id.toLowerCase()}`,
    facets: {
      periods: 'earlyWorks',
      locations: 'grenoble',
      subjects: ['landscapes'],
      techniques: ['watercolor'],
      formats: 'md',
    },
    image: { key: '0123456789abcdef', width: 3000, height: 2000, widths: [480, 1080] },
    ...overrides,
  }
}

const photos = [
  photo('A', {
    search: 'les granges de monges',
    facets: {
      periods: 'earlyWorks',
      locations: 'grenoble',
      subjects: ['landscapes', 'architecture'],
      techniques: ['watercolor', 'chalk'],
      formats: 'md',
    },
  }),
  photo('B', {
    search: 'coucher de soleil sur le nil',
    facets: {
      periods: 'late90s',
      locations: 'travels',
      subjects: ['landscapes'],
      techniques: ['chalk'],
      formats: 'lg',
    },
  }),
  photo('C', {
    search: 'portrait de famille',
    facets: {
      periods: 'earlyWorks',
      locations: 'travels',
      subjects: ['people', 'architecture'],
      techniques: ['ink'],
      formats: 'sm',
    },
  }),
]

describe('filterGalleryPhotos', () => {
  it('returns every photo in deterministic order when filters are empty', () => {
    expect(filterGalleryPhotos(photos, {}).map((item) => item.id)).toEqual(['A', 'B', 'C'])
  })

  it('ORs values inside one facet', () => {
    expect(filterGalleryPhotos(photos, { periods: ['earlyWorks', 'late90s'] }).map((item) => item.id)).toEqual([
      'A',
      'B',
      'C',
    ])
    expect(filterGalleryPhotos(photos, { subjects: ['people', 'architecture'] }).map((item) => item.id)).toEqual([
      'A',
      'C',
    ])
  })

  it('ANDs different facets', () => {
    expect(
      filterGalleryPhotos(photos, { periods: ['earlyWorks'], locations: ['travels'] }).map((item) => item.id)
    ).toEqual(['C'])
    expect(
      filterGalleryPhotos(photos, {
        subjects: ['architecture'],
        techniques: ['watercolor'],
        formats: ['md'],
      }).map((item) => item.id)
    ).toEqual(['A'])
  })

  it('matches comments by case-insensitive substring on normalized text', () => {
    expect(filterGalleryPhotos(photos, { q: '  GRANGES  ' }).map((item) => item.id)).toEqual(['A'])
    expect(filterGalleryPhotos(photos, { q: 'nil' }).map((item) => item.id)).toEqual(['B'])
    expect(filterGalleryPhotos(photos, { q: 'mot absent' })).toEqual([])
  })

  it('returns an empty list for an unknown facet value, including when combined', () => {
    expect(filterGalleryPhotos(photos, { periods: ['valeur-inconnue'] })).toEqual([])
    expect(filterGalleryPhotos(photos, { periods: ['valeur-inconnue'], formats: ['md'] })).toEqual([])
    expect(
      filterGalleryPhotos(photos, { periods: ['earlyWorks', 'valeur-inconnue'], formats: ['md'] }).map((p) => p.id)
    ).toEqual(['A'])
  })

  it('combines search with AND-ed facets', () => {
    expect(filterGalleryPhotos(photos, { q: 'voyage', subjects: ['landscapes'] })).toEqual([])
    expect(
      filterGalleryPhotos(photos, { q: 'soleil', subjects: ['landscapes'], locations: ['travels'] }).map((p) => p.id)
    ).toEqual(['B'])
  })
})

describe('orderPhotosDeterministically', () => {
  it('is stable regardless of the input order', () => {
    const forward = orderPhotosDeterministically(photos).map((item) => item.id)
    const reversed = orderPhotosDeterministically([...photos].reverse()).map((item) => item.id)
    expect(reversed).toEqual(forward)
    expect(orderPhotosDeterministically(photos).map((item) => item.id)).toEqual(forward)
  })
})
