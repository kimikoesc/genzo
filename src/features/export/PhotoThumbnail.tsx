import { useEffect, useState } from 'react'
import { BlobImage } from '../../components/ui'
import type { Edits } from '../../lib/edits'
import type { Photo } from '../../lib/photo'
import { isDefaultEdits } from '../../lib/render'
import { renderInWorker } from '../../lib/renderClient'

/** Thumbnails are rendered at this size: sharp in the grid, fast to make. */
const THUMBNAIL_SIZE = 480
/** Wait for edits to settle before re-rendering, so dragging a slider doesn't queue dozens of renders. */
const RENDER_DELAY_MS = 400

export interface PhotoThumbnailProps {
  photo: Photo
  className?: string
}

/**
 * A photo's thumbnail with its edits (crop, color...) applied. Shows the
 * original right away and swaps in the edited version once the worker has
 * rendered it; an unedited photo just shows the original.
 */
export function PhotoThumbnail({ photo, className }: PhotoThumbnailProps) {
  const [rendered, setRendered] = useState<{ edits: Edits; blob: Blob } | null>(null)
  const unedited = isDefaultEdits(photo.edits)

  useEffect(() => {
    if (unedited) return
    let cancelled = false
    const timer = setTimeout(() => {
      renderInWorker(photo.blob, photo.edits, THUMBNAIL_SIZE)
        .then((blob) => {
          if (!cancelled) setRendered({ edits: photo.edits, blob })
        })
        .catch((error) => console.error('Thumbnail render failed', error))
    }, RENDER_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [photo.blob, photo.edits, unedited])

  // While a new render is pending, keep showing the previous one to avoid flicker.
  const blob = unedited ? photo.blob : (rendered?.blob ?? photo.blob)
  return <BlobImage blob={blob} alt={photo.name} className={className} draggable={false} />
}
