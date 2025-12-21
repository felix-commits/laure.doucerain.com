import type { CollectionEntry } from 'astro:content'
import { useEffect, useMemo, useState } from 'react'
import { applyFilters, type ActiveFilters, type PhotoIndex } from '../utils/photoIndex'
import Filters from './Filters'

type Props = {
  index: PhotoIndex
  photosById: Record<string, CollectionEntry<'photos'>>
}

export const enumLabels = {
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

  useEffect(() => {
    const visible = new Set(filteredIds.map(String))

    const photos = document.querySelectorAll<HTMLDivElement>('.photo[data-id]')

    photos.forEach(el => {
      const id = el.dataset.id
      const isVisible = id && visible.has(id)

      el.classList.toggle('hidden', !isVisible)
    })
  }, [filteredIds])

  return (
    <section className="p-4">
      <div className="flex flex-col flex-1 h-full overflow-y-auto bg-white border border-gray-200 shadow rounded-xl p-4 md:p-5">
        <Filters filters={filters} setFilters={setFilters} labels={enumLabels} />
      </div>
    </section>
  )
}
