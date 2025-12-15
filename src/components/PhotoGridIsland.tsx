import type { CollectionEntry } from 'astro:content'
import { useMemo, useState } from 'react'
import { applyFilters, type ActiveFilters, type PhotoIndex } from '../utils/photoIndex'
import Filters from './Filters'

type Props = {
  index: PhotoIndex
  photosById: Record<string, CollectionEntry<'photos'>>
}

const enumLabels = {
  periods: {
    earlyWorks: 'Premières œuvres',
    late90s: 'Fin des années 90',
    maturity: 'Maturité',
    undetermined: 'Indéterminé',
    early2000s: 'Début 2000',
  },
  locations: {
    villardJulien: 'Villard Julien',
    grenoble: 'Grenoble',
    travels: 'Voyages',
    undetermined: 'Indéterminé',
    oleron: 'Oléron',
  },
  subjects: {
    architecture: 'Architecture',
    animals: 'Animaux',
    landscapes: 'Paysages',
    people: 'Personnes',
    stillLife: 'Nature morte',
  },
  techniques: {
    watercolor: 'Aquarelle',
    charcoal: 'Fusain',
    chalk: 'Craie',
    ink: 'Encre',
    penMarker: 'Stylo/Marqueur',
  },
  formats: {
    sm: 'Petit',
    md: 'Moyen',
    lg: 'Grand',
  },
}

export default function PhotoGridIsland({ index, photosById }: Props) {
  const [filters, setFilters] = useState<ActiveFilters>({})

  const photosByIdMap = useMemo(() => new Map(Object.entries(photosById)), [photosById])

  const filteredIds = useMemo(() => {
    return applyFilters(index, photosByIdMap, filters)
  }, [index, photosByIdMap, filters])

  return (
    <section className='m-4'>
      <Filters filters={filters} setFilters={setFilters} index={index} labels={enumLabels} />

      <div className="grid">
        {filteredIds.map(id => {
          const photo = photosById[id]
          if (!photo) return null

          return photo.data.comment
        })}
      </div>
    </section>
  )
}
