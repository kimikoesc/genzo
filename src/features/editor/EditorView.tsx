import { Button } from '../../components/ui'
import type { Photo } from '../../lib/photo'
import { usePhotos } from '../../state/photoContext'
import { Filmstrip } from './Filmstrip'
import { PreviewCanvas } from './PreviewCanvas'
import { usePreviewPixels } from './usePreviewPixels'
import styles from './EditorView.module.scss'

export interface EditorViewProps {
  photo: Photo
  onOpenPhoto: (id: string) => void
  onBack: () => void
}

/**
 * The editing screen: toolbar on top, photo preview in the middle,
 * adjustment panels on the right and a filmstrip at the bottom.
 */
export function EditorView({ photo, onOpenPhoto, onBack }: EditorViewProps) {
  const { photos } = usePhotos()
  const pixels = usePreviewPixels(photo.blob)

  return (
    <div className={styles.editor}>
      <div className={styles.toolbar}>
        <Button variant="ghost" onClick={onBack}>
          ← Library
        </Button>
        <span className={styles.name}>{photo.name}</span>
      </div>

      <div className={styles.canvasArea}>
        {pixels ? (
          <PreviewCanvas pixels={pixels} edits={photo.edits} label={`Edited ${photo.name}`} />
        ) : (
          <p className={styles.loading}>Loading…</p>
        )}
      </div>

      {/* Adjustment panels (Light, Color, HSL...) are added here in the next steps. */}
      <aside className={styles.sidebar} aria-label="Adjustments" />

      <div className={styles.filmstrip}>
        <Filmstrip photos={photos} currentId={photo.id} onSelect={onOpenPhoto} />
      </div>
    </div>
  )
}
