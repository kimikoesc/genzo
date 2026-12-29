import { useEffect, useState } from 'react'
import { BlobImage } from '../../components/ui'
import type { Edits } from '../../lib/edits'
import type { Photo } from '../../lib/photo'
import { isDefaultEdits } from '../../lib/render'
import { renderInWorker } from '../../lib/renderClient'
import { usePhotos } from '../../state/photoContext'
import styles from './PhotoThumbnail.module.scss'

/** Wait for edits to settle before re-rendering, so dragging a slider doesn't queue dozens of renders. */
const RENDER_DELAY_MS = 200

export interface PhotoThumbnailProps {
  photo: Photo
  className?: string
}

/**
 * A photo's thumbnail with its edits (crop, color...) applied. Built from the
 * small stored `photo.thumbnail`, never the full-size original, so a render
 * takes milliseconds. Shows an empty box until the thumbnail exists (right
 * after upload), "Can't open" if the file can't be decoded, and the unedited
 * thumbnail until the edited one is ready.
 */
export function PhotoThumbnail({ photo, className }: PhotoThumbnailProps) {
  const { isUnreadable } = usePhotos()
  const [rendered, setRendered] = useState<{ edits: Edits; blob: Blob } | null>(null)
  const { thumbnail, edits } = photo
  const unedited = isDefaultEdits(edits)

  useEffect(() => {
    if (unedited || !thumbnail) return
    let cancelled = false
    const timer = setTimeout(() => {
      renderInWorker(thumbnail, edits)
        .then((blob) => {
          if (!cancelled) setRendered({ edits, blob })
        })
        .catch((error) => console.error('Thumbnail render failed', error))
    }, RENDER_DELAY_MS)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [thumbnail, edits, unedited])

  if (!thumbnail && isUnreadable(photo.id)) {
    return (
      <div
        className={`${className ?? ''} ${styles.unreadable}`}
        role="img"
        aria-label={`${photo.name}: can't open this file`}
        title={`Can't open ${photo.name}`}
      >
        Can't open
      </div>
    )
  }
  if (!thumbnail) return <div className={className} role="img" aria-label={photo.name} />
  // While a new render is pending, keep showing the previous one to avoid flicker.
  const blob = unedited ? thumbnail : (rendered?.blob ?? thumbnail)
  return <BlobImage blob={blob} alt={photo.name} className={className} draggable={false} />
}
