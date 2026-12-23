import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react'
import { enumLabels, type ActiveFilters } from '../lib/facets'
import {
  FILTER_STORAGE_KEY,
  hasActiveFilters,
  parseFiltersFromSearch,
  restoreInitialFilters,
  serializeFiltersToSearch,
} from '../lib/filterState'
import { filterGalleryPhotos, type GalleryPhoto } from '../lib/gallery'
import Filters from './Filters'
import GalleryGrid from './GalleryGrid'
import MobileFiltersDialog from './MobileFiltersDialog'

type GalleryAppProps = {
  photos: readonly GalleryPhoto[]
}

function getSessionStorage(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

export default function GalleryApp({ photos }: GalleryAppProps) {
  const [filters, setFiltersState] = useState<ActiveFilters>({})
  const [ready, setReady] = useState(false)
  const [isOpenMobile, setIsOpenMobile] = useState(false)
  const userChangedFiltersRef = useRef(false)

  const totalPhotos = photos.length
  const setFilters: Dispatch<SetStateAction<ActiveFilters>> = useCallback((updater) => {
    userChangedFiltersRef.current = true
    setFiltersState(updater)
  }, [])

  const clearAll = useCallback(() => {
    userChangedFiltersRef.current = true
    setFiltersState({})
  }, [])

  const closeMobile = useCallback(() => setIsOpenMobile(false), [])

  useEffect(() => {
    setFiltersState(restoreInitialFilters(window.location.search, getSessionStorage()))
    setReady(true)
  }, [])

  useEffect(() => {
    const handlePopState = () => {
      if (window.location.pathname !== '/') return
      const fromUrl = parseFiltersFromSearch(window.location.search)
      userChangedFiltersRef.current = false
      setFiltersState(fromUrl.hasFilterParams ? fromUrl.filters : {})
    }

    window.addEventListener('popstate', handlePopState)
    return () => window.removeEventListener('popstate', handlePopState)
  }, [])

  useEffect(() => {
    if (!ready) return

    const timer = window.setTimeout(() => {
      try {
        const storage = getSessionStorage()
        const nextUrl = new URL(window.location.href)

        if (hasActiveFilters(filters)) {
          storage?.setItem(FILTER_STORAGE_KEY, JSON.stringify(filters))
          const query = serializeFiltersToSearch(filters)
          nextUrl.search = query ? `?${query}` : ''
        } else {
          storage?.removeItem(FILTER_STORAGE_KEY)
          nextUrl.search = ''
        }

        if (nextUrl.href !== window.location.href) {
          window.history.replaceState(window.history.state, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`)
        }
      } catch {
        // The gallery remains usable if storage or History API access is denied.
      }
    }, 150)

    return () => window.clearTimeout(timer)
  }, [filters, ready])

  useEffect(() => {
    if (!ready || !userChangedFiltersRef.current) return
    userChangedFiltersRef.current = false
    if (window.scrollY > 0) window.scrollTo(0, 0)
  }, [filters, ready])

  useEffect(() => {
    const trigger = document.getElementById('mobile-filters-toggle')
    if (!trigger) return

    trigger.setAttribute('aria-expanded', String(isOpenMobile))
    trigger.setAttribute('aria-controls', 'mobile-filters-dialog')
    trigger.setAttribute('aria-haspopup', 'dialog')
    trigger.setAttribute(
      'aria-label',
      isOpenMobile ? 'Fermer les filtres et recherche' : 'Ouvrir les filtres et recherche'
    )

    const handleToggle = () => setIsOpenMobile((open) => !open)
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
  }, [isOpenMobile])

  useEffect(() => {
    const handleBeforeSwap = () => setIsOpenMobile(false)
    document.addEventListener('astro:before-swap', handleBeforeSwap)
    return () => document.removeEventListener('astro:before-swap', handleBeforeSwap)
  }, [])

  const deferredQuery = useDeferredValue(filters.q ?? '')
  const querySettled = deferredQuery === (filters.q ?? '')
  const filteredPhotos = useMemo(
    () => filterGalleryPhotos(photos, { ...filters, q: deferredQuery }),
    [deferredQuery, filters, photos]
  )
  const activeCount = filteredPhotos.length
  const countLabel = `${activeCount} photo${activeCount > 1 ? 's' : ''} affichée${activeCount > 1 ? 's' : ''} sur ${totalPhotos}`

  return (
    <div className="flex flex-col lg:flex-row flex-1 min-h-[calc(100vh-var(--header-height))]">
      <div className="flex-1 min-w-0">
        <GalleryGrid photos={filteredPhotos} ready={ready && querySettled} onReset={clearAll} />
      </div>

      <div className="w-full lg:w-80 lg:min-w-[20rem] lg:max-w-xs shrink-0 lg:sticky lg:top-[var(--header-height)] lg:h-[calc(100vh-var(--header-height))]">
        <aside className="w-full h-full">
          {isOpenMobile && (
            <MobileFiltersDialog
              filters={filters}
              setFilters={setFilters}
              activeCount={activeCount}
              totalPhotos={totalPhotos}
              onClose={closeMobile}
            />
          )}

          <div className="hidden lg:flex w-full h-full flex-col p-4 bg-[var(--color-bg)] overflow-y-auto border-l border-[var(--color-border)]">
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-[var(--color-border)]">
              <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-muted)]">Indexation</h2>
              <span className="text-xs font-mono text-[var(--color-text-secondary)]">
                {activeCount}/{totalPhotos}
              </span>
            </div>

            <Filters idPrefix="desktop" filters={filters} setFilters={setFilters} labels={enumLabels} />
          </div>
        </aside>

        <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {ready ? countLabel : ''}
        </span>
      </div>
    </div>
  )
}
