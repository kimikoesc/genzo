import type { Photo } from '../../lib/photo'
import { PhotoCard } from './PhotoCard'
import type { ClickModifiers } from './selection'
import styles from './PhotoGrid.module.scss'

export interface PhotoGridProps {
  photos: Photo[]
  isSelected: (id: string) => boolean
  onSelect: (id: string, modifiers: ClickModifiers) => void
  onToggleFavorite: (photo: Photo) => void
  onOpen: (id: string) => void
}

/** Responsive grid of photo thumbnails. Fits as many columns as the width allows. */
export function PhotoGrid({
  photos,
  isSelected,
  onSelect,
  onToggleFavorite,
  onOpen,
}: PhotoGridProps) {
  return (
    <div className={styles.grid}>
      {photos.map((photo) => (
        <PhotoCard
          key={photo.id}
          photo={photo}
          selected={isSelected(photo.id)}
          onSelect={(modifiers) => onSelect(photo.id, modifiers)}
          onToggleFavorite={() => onToggleFavorite(photo)}
          onOpen={() => onOpen(photo.id)}
        />
      ))}
    </div>
  )
}
