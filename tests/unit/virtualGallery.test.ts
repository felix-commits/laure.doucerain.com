import { describe, expect, it } from 'vitest'
import { computeVirtualLayout, getGalleryColumns, getVisibleRowRange } from '../../src/lib/virtualGallery'

describe('virtual gallery math', () => {
  it('switches columns at 640 and 1280 pixels', () => {
    expect(getGalleryColumns(375)).toBe(1)
    expect(getGalleryColumns(768)).toBe(2)
    expect(getGalleryColumns(1279)).toBe(2)
    expect(getGalleryColumns(1280)).toBe(4)
    expect(getGalleryColumns(1440)).toBe(4)
  })

  it('computes uniform 4:3 rows and total scroll height for 1500 photos', () => {
    const mobile = computeVirtualLayout({ containerWidth: 351, viewportWidth: 375, itemCount: 1500 })
    expect(mobile.columns).toBe(1)
    expect(mobile.totalRows).toBe(1500)
    expect(mobile.rowHeight).toBeCloseTo(351 * 0.75)
    expect(mobile.totalHeight).toBeCloseTo(1500 * mobile.rowPitch - mobile.gap)

    const desktop = computeVirtualLayout({ containerWidth: 1120, viewportWidth: 1440, itemCount: 1500 })
    expect(desktop.columns).toBe(4)
    expect(desktop.totalRows).toBe(375)
    expect(desktop.totalHeight).toBeCloseTo(375 * desktop.rowPitch - desktop.gap)
  })

  it('renders a bounded window with overscan around the visible rows', () => {
    const range = getVisibleRowRange({
      scrollY: 2000,
      viewportHeight: 900,
      gridTop: 60,
      rowPitch: 216,
      totalRows: 375,
      overscanRows: 2,
    })
    expect(range.startRow).toBe(6)
    expect(range.endRow).toBe(16)
    expect(range.endRow - range.startRow).toBeLessThan(12)
  })

  it('clamps the window at the end and handles empty results', () => {
    expect(
      getVisibleRowRange({ scrollY: 999999, viewportHeight: 900, gridTop: 60, rowPitch: 216, totalRows: 10 })
    ).toEqual({ startRow: 7, endRow: 10 })
    expect(getVisibleRowRange({ scrollY: 0, viewportHeight: 900, gridTop: 60, rowPitch: 216, totalRows: 0 })).toEqual({
      startRow: 0,
      endRow: 0,
    })
  })
})
