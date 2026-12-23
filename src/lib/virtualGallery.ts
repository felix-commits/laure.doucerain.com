export const INITIAL_BATCH_SIZE = 24
export const OVERSCAN_ROWS = 2

export type VirtualLayout = {
  columns: number
  gap: number
  rowHeight: number
  rowPitch: number
  totalHeight: number
  totalRows: number
}

export type VisibleRowRange = {
  startRow: number
  endRow: number
}

export function getGalleryColumns(viewportWidth: number): number {
  if (viewportWidth >= 1280) return 4
  if (viewportWidth >= 640) return 2
  return 1
}

export function getGalleryGap(viewportWidth: number): number {
  return viewportWidth >= 640 ? 16 : 12
}

export function computeVirtualLayout({
  containerWidth,
  viewportWidth,
  itemCount,
}: {
  containerWidth: number
  viewportWidth: number
  itemCount: number
}): VirtualLayout {
  const columns = getGalleryColumns(viewportWidth)
  const gap = getGalleryGap(viewportWidth)
  const safeWidth = Math.max(containerWidth, 1)
  const cellWidth = Math.max((safeWidth - gap * (columns - 1)) / columns, 1)
  const rowHeight = (cellWidth * 3) / 4
  const rowPitch = rowHeight + gap
  const totalRows = Math.ceil(itemCount / columns)
  const totalHeight = totalRows > 0 ? totalRows * rowPitch - gap : 0

  return { columns, gap, rowHeight, rowPitch, totalHeight, totalRows }
}

export function getVisibleRowRange({
  scrollY,
  viewportHeight,
  gridTop,
  rowPitch,
  totalRows,
  overscanRows = OVERSCAN_ROWS,
}: {
  scrollY: number
  viewportHeight: number
  gridTop: number
  rowPitch: number
  totalRows: number
  overscanRows?: number
}): VisibleRowRange {
  if (totalRows <= 0) return { startRow: 0, endRow: 0 }

  const pitch = Math.max(rowPitch, 1)
  const viewTop = Math.max(0, scrollY - gridTop)
  const viewBottom = Math.max(viewTop, scrollY + viewportHeight - gridTop)
  const firstVisible = Math.min(totalRows - 1, Math.max(0, Math.floor(viewTop / pitch)))
  const lastVisible = Math.min(
    totalRows - 1,
    Math.max(firstVisible, Math.floor(Math.max(viewTop, viewBottom - 1) / pitch))
  )

  return {
    startRow: Math.max(0, firstVisible - overscanRows),
    endRow: Math.min(totalRows, lastVisible + overscanRows + 1),
  }
}
