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

  useEffect(() => {
    const handleToggle = () => setIsOpenMobile(prev => !prev)
    const handleClose = () => setIsOpenMobile(false)
    const handleOpen = () => setIsOpenMobile(true)

    window.addEventListener('toggle-mobile-filters', handleToggle)
    window.addEventListener('close-mobile-filters', handleClose)
    window.addEventListener('open-mobile-filters', handleOpen)

    return () => {
      window.removeEventListener('toggle-mobile-filters', handleToggle)
      window.removeEventListener('close-mobile-filters', handleClose)
      window.removeEventListener('open-mobile-filters', handleOpen)
    }
  }, [])

  useEffect(() => {
    if (isOpenMobile) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpenMobile])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpenMobile) {
        setIsOpenMobile(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpenMobile])

  const activeCount = filteredIds.length

  return (
    <aside className="w-full h-full">
      {/* Mobile Modal Drawer (slides down on open, slides back up on close) */}
      <div
        className={`lg:hidden fixed inset-0 z-50 bg-[var(--color-bg)] flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] ${
          isOpenMobile
            ? 'translate-y-0 pointer-events-auto'
            : '-translate-y-full pointer-events-none'
        }`}
        role="dialog"
        aria-modal="true"
        aria-hidden={!isOpenMobile}
        aria-label="Filtres et recherche"
      >
        {/* Mobile Header Bar with Close Button */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-surface)] select-none shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-muted)]">
              Indexation
            </span>
            <span className="text-xs font-mono text-[var(--color-text-secondary)]">
              ({activeCount}/{totalPhotos})
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsOpenMobile(false)}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono lowercase rounded border border-[var(--color-border)] hover:border-[var(--color-border-strong)] bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)] cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[var(--color-focus-ring)]"
            aria-label="Fermer les filtres"
            title="Fermer"
          >
            <svg
              className="w-3.5 h-3.5"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
            <span>fermer</span>
          </button>
        </div>

        {/* Mobile Drawer Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 bg-[var(--color-surface)]">
          <Filters filters={filters} setFilters={setFilters} labels={enumLabels} />
        </div>

        {/* Mobile Drawer Footer with Results CTA */}
        <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-surface)] shrink-0">
          <button
            type="button"
            onClick={() => setIsOpenMobile(false)}
            className="w-full py-2.5 px-4 bg-[var(--color-text-primary)] text-[var(--color-bg)] text-xs font-mono uppercase tracking-wider font-semibold rounded hover:opacity-90 transition-opacity cursor-pointer text-center"
          >
            Afficher {activeCount} photo{activeCount > 1 ? 's' : ''}
          </button>
        </div>
      </div>

      {/* Desktop Sticky Sidebar */}
      <div className="hidden lg:flex w-full h-full flex-col p-4 bg-[var(--color-surface)] overflow-y-auto border-l border-[var(--color-border)]">
        <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-border)]">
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
