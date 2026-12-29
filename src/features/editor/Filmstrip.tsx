import { useEffect, useRef } from 'react'
import { Badge } from '../../components/ui'
import { isRawFileName } from '../../lib/files'
import type { Photo } from '../../lib/photo'
import { PhotoThumbnail } from '../export/PhotoThumbnail'
import styles from './Filmstrip.module.scss'

export interface FilmstripProps {
  photos: Photo[]
  currentId: string
  onSelect: (id: string) => void
}

/** Row of thumbnails under the editor for jumping between photos, tagged RAW and ★ (favorite) like the library. */
export function Filmstrip({ photos, currentId, onSelect }: FilmstripProps) {
  const stripRef = useRef<HTMLElement>(null)

  // Keep the current photo visible, e.g. after moving with the arrow keys.
  useEffect(() => {
    stripRef.current
      ?.querySelector('[aria-current="true"]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [currentId])

  return (
    <nav ref={stripRef} className={styles.filmstrip} aria-label="Photos">
      {photos.map((photo) => (
        <button
          key={photo.id}
          type="button"
          className={styles.item}
          aria-current={photo.id === currentId}
          onClick={() => onSelect(photo.id)}
          title={photo.name}
        >
          <PhotoThumbnail photo={photo} className={styles.image} />
          {isRawFileName(photo.name) && (
            <Badge className={styles.raw} title="Camera RAW file">
              RAW
            </Badge>
          )}
          {photo.favorite && (
            <Badge className={styles.favorite} title="Favorite" aria-label="Favorite">
              ★
            </Badge>
          )}
        </button>
      ))}
    </nav>
  )
}
