import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction, type SyntheticEvent } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { enumLabels, type ActiveFilters } from '../lib/facets'
import Filters from './Filters'

type MobileFiltersDialogProps = {
  filters: ActiveFilters
  setFilters: Dispatch<SetStateAction<ActiveFilters>>
  activeCount: number
  totalPhotos: number
  onClose: () => void
}

export default function MobileFiltersDialog({
  filters,
  setFilters,
  activeCount,
  totalPhotos,
  onClose,
}: MobileFiltersDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const previousOverflow = document.body.style.overflow
    if (!dialog.open) dialog.showModal()
    document.body.style.overflow = 'hidden'
    dialog.querySelector<HTMLElement>('[data-autofocus]')?.focus()

    const handleTabKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const focusable = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.getClientRects().length > 0)
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) {
        event.preventDefault()
        dialog.focus()
        return
      }

      const active = document.activeElement
      if (event.shiftKey && (active === first || !dialog.contains(active))) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
        event.preventDefault()
        first.focus()
      }
    }
    dialog.addEventListener('keydown', handleTabKey)

    const desktopQuery = window.matchMedia('(min-width: 1024px)')
    const handleBreakpointChange = () => {
      if (desktopQuery.matches) onClose()
    }
    desktopQuery.addEventListener('change', handleBreakpointChange)

    return () => {
      dialog.removeEventListener('keydown', handleTabKey)
      desktopQuery.removeEventListener('change', handleBreakpointChange)
      if (dialog.open) dialog.close()
      document.body.style.overflow = previousOverflow

      const trigger = document.getElementById('mobile-filters-toggle')
      if (trigger && !window.matchMedia('(min-width: 1024px)').matches) {
        trigger.focus()
      }
    }
  }, [onClose])

  const handleCancel = useCallback(
    (event: SyntheticEvent<HTMLDialogElement>) => {
      event.preventDefault()
      onClose()
    },
    [onClose]
  )

  return (
    <dialog
      ref={dialogRef}
      id="mobile-filters-dialog"
      className="mobile-filters-dialog lg:hidden fixed inset-0 z-50 m-0 h-dvh max-h-none w-full max-w-none flex flex-col bg-[var(--color-bg)] p-0 text-[var(--color-text-primary)] border-0"
      aria-modal="true"
      aria-labelledby="mobile-filters-title"
      onCancel={handleCancel}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--color-border)] bg-[var(--color-bg)] select-none shrink-0">
        <div className="flex items-center gap-2">
          <h2
            id="mobile-filters-title"
            className="text-xs font-mono uppercase tracking-wider text-[var(--color-text-muted)]"
          >
            Indexation
          </h2>
          <span className="text-xs font-mono text-[var(--color-text-secondary)]">
            ({activeCount}/{totalPhotos})
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1 text-xs font-mono lowercase text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:underline cursor-pointer bg-transparent border-0 p-0"
          aria-label="Fermer les filtres"
          title="Fermer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
          <span>fermer</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 bg-[var(--color-bg)]">
        <Filters idPrefix="mobile" filters={filters} setFilters={setFilters} labels={enumLabels} />
      </div>

      <div className="p-3 border-t border-[var(--color-border)] bg-[var(--color-bg)] shrink-0 flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 text-xs font-mono lowercase text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:underline cursor-pointer bg-transparent border-0 p-0"
        >
          afficher {activeCount} photo{activeCount > 1 ? 's' : ''}
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>
    </dialog>
  )
}
