export const MEDIA_WIDTHS = [320, 480, 800, 1080, 1440, 1920] as const
export const MEDIA_QUALITY = 80
export const MEDIA_FORMAT = 'webp'
export const MEDIA_MANIFEST_VERSION = 1

export type GalleryImage = {
  key: string
  width: number
  height: number
  widths: number[]
}

export type MediaManifest = {
  version: number
  quality: number
  format: typeof MEDIA_FORMAT
  photos: Record<string, GalleryImage>
}

export const GALLERY_IMAGE_SIZES = [
  '(min-width: 1280px) calc(25vw - 120px)',
  '(min-width: 1024px) calc(50vw - 204px)',
  '(min-width: 640px) calc(50vw - 44px)',
  'calc(100vw - 40px)',
].join(', ')

export function getGalleryWidthsForSource(originalWidth: number): number[] {
  const width = Math.round(originalWidth)
  if (!Number.isFinite(width) || width <= 0) {
    throw new Error(`Largeur d'image invalide : ${originalWidth}`)
  }

  const widths: number[] = MEDIA_WIDTHS.filter((candidate) => candidate <= width)
  const maxBreakpoint = MEDIA_WIDTHS[MEDIA_WIDTHS.length - 1]

  if (width < maxBreakpoint && widths[widths.length - 1] !== width) {
    widths.push(width)
  }

  if (widths.length === 0) {
    widths.push(width)
  }

  return Array.from(new Set(widths)).sort((a, b) => a - b)
}

export function mediaAssetUrl(key: string, width: number): string {
  return `/media/${key}/${width}.${MEDIA_FORMAT}`
}

export function buildMediaSrcSet(image: GalleryImage): string {
  return image.widths.map((width) => `${mediaAssetUrl(image.key, width)} ${width}w`).join(', ')
}

export function chooseFallbackWidth(image: GalleryImage, preferredWidth = 480): number {
  return image.widths.find((width) => width >= preferredWidth) ?? image.widths[image.widths.length - 1] ?? image.width
}

export function getDetailImageSizes(width: number, height: number): string {
  const ratio = width / height
  const heightLimitedWidth = Math.round(75 * ratio * 100) / 100

  return [
    `(min-width: 1024px) min(calc(100vw - 28rem), calc(${heightLimitedWidth}vh))`,
    '(min-width: 640px) calc(100vw - 4rem)',
    'calc(100vw - 2rem)',
  ].join(', ')
}
