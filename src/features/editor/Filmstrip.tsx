import { BlobImage } from '../../components/ui'
import type { Photo } from '../../lib/photo'
import styles from './Filmstrip.module.scss'

export interface FilmstripProps {
  photos: Photo[]
  currentId: string
  onSelect: (id: string) => void
}

/** Row of thumbnails under the editor for jumping between photos. */
export function Filmstrip({ photos, currentId, onSelect }: FilmstripProps) {
  return (
    <nav className={styles.filmstrip} aria-label="Photos">
      {photos.map((photo) => (
        <button
          key={photo.id}
          type="button"
          className={styles.item}
          aria-current={photo.id === currentId}
          onClick={() => onSelect(photo.id)}
        >
          <BlobImage blob={photo.blob} alt={photo.name} className={styles.image} />
        </button>
      ))}
    </nav>
  )
}
