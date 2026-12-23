import type { CollectionEntry } from 'astro:content'
import { normalizeSearchText, type GalleryPhoto } from '../lib/gallery'
import type { GalleryImage } from '../lib/media'

export function toGalleryPhoto(entry: CollectionEntry<'photos'>, image: GalleryImage | undefined): GalleryPhoto {
  if (entry.data.image && !image) {
    throw new Error(`Aucun dérivé média n’a été généré pour la photo ${entry.id}.`)
  }

  return {
    id: entry.id,
    href: `/${entry.id}`,
    search: normalizeSearchText(entry.data.comment),
    facets: {
      periods: entry.data.periods ?? null,
      locations: entry.data.locations ?? null,
      subjects: entry.data.subjects ?? [],
      techniques: entry.data.techniques ?? [],
      formats: entry.data.formats ?? null,
    },
    image: image ?? null,
  }
}
