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
  const [isOpenMobile, setIsOpenMobile] = useState(false)

  const photosByIdMap = useMemo(() => new Map(Object.entries(photosById)), [photosById])

  const totalPhotos = useMemo(() => Object.keys(photosById).length, [photosById])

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

  const activeCount = filteredIds.length

  return (
    <aside className="w-full h-full flex flex-col">
      {/* Mobile Toggle Bar */}
      <div className="lg:hidden flex items-center justify-between p-3 border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <button
          type="button"
          onClick={() => setIsOpenMobile(prev => !prev)}
          className="flex items-center gap-2 text-xs font-mono lowercase px-3 py-1.5 border border-[var(--color-border)] hover:border-[var(--color-border-strong)] rounded bg-[var(--color-bg)] text-[var(--color-text-primary)]"
        >
          <span>{isOpenMobile ? '✕ masquer filtres' : '⚡ filtres & recherche'}</span>
        </button>
        <span className="text-xs font-mono text-[var(--color-text-muted)]">
          {activeCount}/{totalPhotos} photo{totalPhotos > 1 ? 's' : ''}
        </span>
      </div>

      {/* Desktop & Mobile Accordion Content */}
      <div
        className={`w-full flex-1 flex-col p-4 bg-[var(--color-surface)] overflow-y-auto border-l border-[var(--color-border)] ${
          isOpenMobile ? 'flex' : 'hidden lg:flex'
        }`}
      >
        <div className="hidden lg:flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-border)]">
          <h3 className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-muted)]">
            Indexation
          </h3>
          <span className="text-xs font-mono text-[var(--color-text-secondary)]">
            {activeCount}/{totalPhotos}
          </span>
        </div>

        <Filters filters={filters} setFilters={setFilters} labels={enumLabels} />
      </div>
    </aside>
  )
}
