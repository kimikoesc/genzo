import type { MouseEvent } from 'react'
import { Badge, Checkbox, IconButton } from '../../components/ui'
import { isRawFileName } from '../../lib/files'
import type { Photo } from '../../lib/photo'
import { PhotoThumbnail } from '../export/PhotoThumbnail'
import type { ClickModifiers } from './selection'
import styles from './PhotoCard.module.scss'

export interface PhotoCardProps {
  photo: Photo
  selected: boolean
  onSelect: (modifiers: ClickModifiers) => void
  onToggleFavorite: () => void
  /** Double-click shortcut: opens the photo in Develop. */
  onOpen: () => void
}

/** One thumbnail in the grid, with a select checkbox, a favorite star and a RAW tag for camera RAW files. */
export function PhotoCard({ photo, selected, onSelect, onToggleFavorite, onOpen }: PhotoCardProps) {
  const handleClick = (e: MouseEvent) =>
    onSelect({ range: e.shiftKey, toggle: e.metaKey || e.ctrlKey })

  // The checkbox and star sit inside the clickable card; stop their clicks
  // from bubbling up, or the card would also handle them as a selection click.
  const stop = (e: MouseEvent) => e.stopPropagation()

  return (
    <div
      className={[styles.card, selected && styles.selected].filter(Boolean).join(' ')}
      onClick={handleClick}
      onDoubleClick={onOpen}
    >
      <PhotoThumbnail photo={photo} className={styles.image} />

      {isRawFileName(photo.name) && (
        <Badge className={styles.rawBadge} title="Camera RAW file">
          RAW
        </Badge>
      )}

      <span className={styles.checkbox} onClick={stop}>
        <Checkbox
          label={`Select ${photo.name}`}
          hideLabel
          checked={selected}
          onChange={() => onSelect({ range: false, toggle: true })}
        />
      </span>

      <IconButton
        className={styles.favorite}
        label={photo.favorite ? 'Remove from favorites' : 'Add to favorites'}
        active={photo.favorite}
        onClick={(e) => {
          stop(e)
          onToggleFavorite()
        }}
      >
        {photo.favorite ? '★' : '☆'}
      </IconButton>
    </div>
  )
}
