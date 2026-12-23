import type { GalleryPhoto } from '../lib/gallery'
import { GALLERY_IMAGE_SIZES, buildMediaSrcSet, chooseFallbackWidth, mediaAssetUrl } from '../lib/media'

type PhotoCardProps = {
  photo: GalleryPhoto
  eager?: boolean
  highPriority?: boolean
  sizes?: string
}

export default function PhotoCard({
  photo,
  eager = false,
  highPriority = false,
  sizes = GALLERY_IMAGE_SIZES,
}: PhotoCardProps) {
  const { image } = photo
  const fallbackWidth = image ? chooseFallbackWidth(image) : 0

  return (
    <article
      className="photo photo-card group flex flex-col border border-transparent hover:border-[var(--color-border-strong)] transition-colors duration-150 overflow-hidden"
      data-id={photo.id}
    >
      <a
        href={photo.href}
        className="relative flex w-full aspect-[4/3] items-center justify-center overflow-hidden p-2 sm:p-2.5 select-none"
        draggable={false}
      >
        {image ? (
          <img
            src={mediaAssetUrl(image.key, fallbackWidth)}
            srcSet={buildMediaSrcSet(image)}
            sizes={sizes}
            width={image.width}
            height={image.height}
            alt={photo.id}
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={highPriority ? 'high' : undefined}
            className="block max-w-full max-h-full w-auto h-auto object-contain"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs font-mono text-[var(--color-text-muted)]">
            pas d’image
          </div>
        )}
      </a>
    </article>
  )
}
