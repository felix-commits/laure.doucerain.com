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

const FACET_KEYS = ['periods', 'locations', 'subjects', 'techniques', 'formats'] as const

function getInitialFilters(): ActiveFilters {
  if (typeof window === 'undefined') return {}

  try {
    const params = new URLSearchParams(window.location.search)
    const urlFilters: ActiveFilters = {}
    let hasUrlFilters = false

    const q = params.get('q')
    if (q) {
      urlFilters.q = q
      hasUrlFilters = true
    }

    for (const key of FACET_KEYS) {
      const val = params.get(key)
      if (val) {
        urlFilters[key] = val.split(',').filter(Boolean)
        hasUrlFilters = true
      }
    }

    if (hasUrlFilters) {
      return urlFilters
    }

    const saved = sessionStorage.getItem('photo_grid_filters')
    if (saved) {
      return JSON.parse(saved)
    }
  } catch (e) {
    console.error('Error loading initial filters:', e)
  }

  return {}
}

export default function PhotoGridIsland({ index, photosById }: Props) {
  const [filters, setFilters] = useState<ActiveFilters>(getInitialFilters)
  const [isOpenMobile, setIsOpenMobile] = useState(false)

  const photosByIdMap = useMemo(() => new Map(Object.entries(photosById)), [photosById])

  const totalPhotos = useMemo(() => Object.keys(photosById).length, [photosById])

  const filteredIds = useMemo(() => {
    return applyFilters(index, photosByIdMap, filters)
  }, [index, photosByIdMap, filters])

  // Save filters to sessionStorage and sync URL query parameters
  useEffect(() => {
    try {
      const hasAnyFilter = Boolean(
        filters.q ||
        filters.periods?.length ||
        filters.locations?.length ||
        filters.subjects?.length ||
        filters.techniques?.length ||
        filters.formats?.length
      )

      if (hasAnyFilter) {
        sessionStorage.setItem('photo_grid_filters', JSON.stringify(filters))

        const params = new URLSearchParams()
        if (filters.q) params.set('q', filters.q)
        for (const key of FACET_KEYS) {
          if (filters[key]?.length) {
            params.set(key, filters[key]!.join(','))
          }
        }
        const queryString = params.toString()
        const newUrl = queryString ? `${window.location.pathname}?${queryString}` : window.location.pathname
        window.history.replaceState(null, '', newUrl)
      } else {
        sessionStorage.removeItem('photo_grid_filters')
        if (window.location.search) {
          window.history.replaceState(null, '', window.location.pathname)
        }
      }
    } catch (e) {
      console.error('Error persisting filters:', e)
    }
  }, [filters])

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
