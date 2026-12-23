import { describe, expect, it } from 'vitest'
import {
  GALLERY_SCROLL_STORAGE_KEY,
  readGalleryScrollPosition,
  writeGalleryScrollPosition,
} from '../../src/lib/scrollState'

function storage(): Pick<Storage, 'getItem' | 'setItem'> {
  let value: string | null = null
  return {
    getItem: (key) => (key === GALLERY_SCROLL_STORAGE_KEY ? value : null),
    setItem: (key, next) => {
      if (key === GALLERY_SCROLL_STORAGE_KEY) value = next
    },
  }
}

describe('gallery scroll state', () => {
  it('round-trips scroll positions per history entry', () => {
    const memory = storage()
    writeGalleryScrollPosition(memory, 2, 900.4)
    writeGalleryScrollPosition(memory, 3, 1200)
    expect(readGalleryScrollPosition(memory, 2)).toBe(900)
    expect(readGalleryScrollPosition(memory, 3)).toBe(1200)
    expect(readGalleryScrollPosition(memory, 9)).toBe(0)
  })

  it('rejects corrupted, negative and non-finite values', () => {
    const memory = storage()
    writeGalleryScrollPosition(memory, 1, -50)
    writeGalleryScrollPosition(memory, 2, Number.POSITIVE_INFINITY)
    expect(readGalleryScrollPosition(memory, 1)).toBe(0)
    expect(readGalleryScrollPosition(memory, 2)).toBe(0)

    memory.setItem(GALLERY_SCROLL_STORAGE_KEY, '{bad')
    expect(readGalleryScrollPosition(memory, 1)).toBe(0)
  })
})
