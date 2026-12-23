import { describe, expect, it } from 'vitest'
import {
  GALLERY_IMAGE_SIZES,
  MEDIA_WIDTHS,
  buildMediaSrcSet,
  chooseFallbackWidth,
  getDetailImageSizes,
  getGalleryWidthsForSource,
  mediaAssetUrl,
} from '../../src/lib/media'

describe('responsive media helpers', () => {
  it('uses the shared responsive width set capped by the source width', () => {
    expect(getGalleryWidthsForSource(3000)).toEqual([...MEDIA_WIDTHS])
    expect(getGalleryWidthsForSource(1000)).toEqual([320, 480, 800, 1000])
    expect(getGalleryWidthsForSource(200)).toEqual([200])
  })

  it('builds width-descriptor srcsets with content-hashed paths', () => {
    const image = { key: '0123456789abcdef', width: 3000, height: 2000, widths: [480, 1080] }
    expect(buildMediaSrcSet(image)).toBe(
      '/media/0123456789abcdef/480.webp 480w, /media/0123456789abcdef/1080.webp 1080w'
    )
    expect(mediaAssetUrl(image.key, 480)).toBe('/media/0123456789abcdef/480.webp')
    expect(chooseFallbackWidth(image)).toBe(480)
  })

  it('provides gallery sizes for the one, two and four-column layouts with the sidebar', () => {
    expect(GALLERY_IMAGE_SIZES).toContain('(min-width: 1280px) calc(25vw - 120px)')
    expect(GALLERY_IMAGE_SIZES).toContain('(min-width: 1024px) calc(50vw - 204px)')
    expect(GALLERY_IMAGE_SIZES).toContain('(min-width: 640px) calc(50vw - 44px)')
    expect(GALLERY_IMAGE_SIZES).toContain('calc(100vw - 40px)')
  })

  it('computes detail sizes from viewport height and the image aspect ratio', () => {
    const landscape = getDetailImageSizes(3000, 2000)
    const portrait = getDetailImageSizes(2000, 3000)
    expect(landscape).toContain('calc(112.5vh)')
    expect(portrait).toContain('calc(50vh)')
    expect(landscape).toContain('calc(100vw - 28rem)')
  })
})
