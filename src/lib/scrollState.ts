export const GALLERY_SCROLL_STORAGE_KEY = 'photo_grid_scroll_positions'
const MAX_STORED_ENTRIES = 20

type StoredScrollPositions = Record<string, number>

function readMap(storage: Pick<Storage, 'getItem'> | null): StoredScrollPositions {
  if (!storage) return {}

  try {
    const raw = storage.getItem(GALLERY_SCROLL_STORAGE_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}

    const result: StoredScrollPositions = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        result[key] = Math.round(value)
      }
    }
    return result
  } catch {
    return {}
  }
}

export function readGalleryScrollPosition(storage: Pick<Storage, 'getItem'> | null, historyIndex: number): number {
  const value = readMap(storage)[String(historyIndex)]
  return typeof value === 'number' ? value : 0
}

export function writeGalleryScrollPosition(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  historyIndex: number,
  scrollY: number
): void {
  if (!storage || !Number.isFinite(scrollY) || scrollY < 0) return

  try {
    const map = readMap(storage)
    map[String(historyIndex)] = Math.round(scrollY)
    const trimmed = Object.fromEntries(Object.entries(map).slice(-MAX_STORED_ENTRIES))
    storage.setItem(GALLERY_SCROLL_STORAGE_KEY, JSON.stringify(trimmed))
  } catch {
    // Scroll restoration still falls back to the router when storage is unavailable.
  }
}
