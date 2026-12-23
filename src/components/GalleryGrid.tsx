import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { GalleryPhoto } from '../lib/gallery'
import { readGalleryScrollPosition, writeGalleryScrollPosition } from '../lib/scrollState'
import {
  INITIAL_BATCH_SIZE,
  computeVirtualLayout,
  getVisibleRowRange,
  type VisibleRowRange,
  type VirtualLayout,
} from '../lib/virtualGallery'
import PhotoCard from './PhotoCard'

type GalleryGridProps = {
  photos: readonly GalleryPhoto[]
  ready: boolean
  onReset: () => void
}

type LayoutWithOffset = VirtualLayout & { gridTop: number }

export default function GalleryGrid({ photos, ready, onReset }: GalleryGridProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const layoutRef = useRef<LayoutWithOffset | null>(null)
  const itemCountRef = useRef(photos.length)
  const restoredScrollRef = useRef(false)
  const [mounted, setMounted] = useState(false)
  const [layout, setLayout] = useState<VirtualLayout | null>(null)
  const [range, setRange] = useState<VisibleRowRange>({ startRow: 0, endRow: 0 })

  const updateRange = useCallback((scrollY = window.scrollY) => {
    const current = layoutRef.current
    if (!current) return

    const totalRows = Math.ceil(itemCountRef.current / current.columns)
    const next = getVisibleRowRange({
      scrollY,
      viewportHeight: window.innerHeight,
      gridTop: current.gridTop,
      rowPitch: current.rowPitch,
      totalRows,
    })

    setRange((previous) => (previous.startRow === next.startRow && previous.endRow === next.endRow ? previous : next))
  }, [])

  const measureLayout = useCallback(() => {
    const container = containerRef.current
    if (!container) return

    const rect = container.getBoundingClientRect()
    const nextLayout = computeVirtualLayout({
      containerWidth: rect.width,
      viewportWidth: window.innerWidth,
      itemCount: itemCountRef.current,
    })
    const withOffset: LayoutWithOffset = { ...nextLayout, gridTop: rect.top + window.scrollY }
    layoutRef.current = withOffset
    setLayout(nextLayout)
    updateRange()
  }, [updateRange])

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    const persistScrollPosition = () => {
      const state = window.history.state as { index?: unknown } | null
      const historyIndex = typeof state?.index === 'number' ? state.index : 0
      try {
        writeGalleryScrollPosition(window.sessionStorage, historyIndex, window.scrollY)
      } catch {
        // Storage can be unavailable in privacy modes.
      }
    }

    document.addEventListener('astro:before-swap', persistScrollPosition)
    window.addEventListener('pagehide', persistScrollPosition)
    return () => {
      document.removeEventListener('astro:before-swap', persistScrollPosition)
      window.removeEventListener('pagehide', persistScrollPosition)
    }
  }, [])

  useEffect(() => {
    if (!mounted) return

    const container = containerRef.current
    if (!container) return

    measureLayout()
    const resizeObserver = new ResizeObserver(measureLayout)
    resizeObserver.observe(container)
    window.addEventListener('resize', measureLayout)

    let frame = 0
    const onScroll = () => {
      if (frame) return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        const current = layoutRef.current
        if (!current) return
        current.gridTop = container.getBoundingClientRect().top + window.scrollY
        updateRange()
      })
    }

    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      window.removeEventListener('resize', measureLayout)
      window.removeEventListener('scroll', onScroll)
    }
  }, [mounted, measureLayout, updateRange])

  useEffect(() => {
    if (!mounted) return
    itemCountRef.current = photos.length
    updateRange()
  }, [mounted, photos.length, updateRange])

  useLayoutEffect(() => {
    const current = layoutRef.current
    if (!mounted || !ready || !current || restoredScrollRef.current) return

    restoredScrollRef.current = true
    const state = window.history.state as { index?: unknown; scrollY?: unknown } | null
    const historyIndex = typeof state?.index === 'number' ? state.index : 0
    let storedScroll = 0
    try {
      storedScroll = readGalleryScrollPosition(window.sessionStorage, historyIndex)
    } catch {
      // Ignore storage access errors and use the router's position when available.
    }
    const routerScroll = typeof state?.scrollY === 'number' && state.scrollY > 0 ? state.scrollY : 0
    const targetScroll = Math.max(storedScroll, routerScroll)

    if (targetScroll > 0) {
      window.scrollTo(window.scrollX, targetScroll)
      updateRange(targetScroll)
    }
  }, [mounted, ready, layout, photos.length, updateRange])

  if (photos.length === 0) {
    return (
      <section className="w-full p-3 sm:p-4">
        <div
          className="flex min-h-64 flex-col items-center justify-center gap-4 border border-[var(--color-border)] px-6 text-center"
          role="status"
        >
          <p className="text-sm text-[var(--color-text-secondary)]">Aucune photo ne correspond à ces critères.</p>
          <button
            type="button"
            onClick={onReset}
            className="text-xs font-mono lowercase text-[var(--color-text-muted)] underline underline-offset-4 hover:text-[var(--color-text-primary)] cursor-pointer bg-transparent border-0 p-0"
          >
            réinitialiser les filtres
          </button>
        </div>
      </section>
    )
  }

  if (!mounted || !layout) {
    return (
      <section className="w-full p-3 sm:p-4">
        <div
          ref={containerRef}
          id="photo-grid"
          className="photo-grid-progressive grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4"
        >
          {photos.slice(0, INITIAL_BATCH_SIZE).map((photo, index) => (
            <PhotoCard key={photo.id} photo={photo} eager={index < 4} highPriority={index === 0} />
          ))}
        </div>
      </section>
    )
  }

  const startIndex = range.startRow * layout.columns
  const endIndex = Math.min(photos.length, range.endRow * layout.columns)
  const visiblePhotos = photos.slice(startIndex, endIndex)

  return (
    <section className="w-full p-3 sm:p-4">
      <div
        ref={containerRef}
        id="photo-grid"
        className="photo-grid-viewport"
        style={{ height: `${layout.totalHeight}px` }}
      >
        <div
          className="photo-grid-window"
          style={{
            transform: `translateY(${range.startRow * layout.rowPitch}px)`,
            gridTemplateColumns: `repeat(${layout.columns}, minmax(0, 1fr))`,
            gap: `${layout.gap}px`,
          }}
        >
          {visiblePhotos.map((photo, offset) => {
            const globalIndex = startIndex + offset
            return <PhotoCard key={photo.id} photo={photo} eager={globalIndex < 4} highPriority={globalIndex === 0} />
          })}
        </div>
      </div>
    </section>
  )
}
