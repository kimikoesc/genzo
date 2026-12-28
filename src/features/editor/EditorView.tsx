import { Button } from '../../components/ui'
import type { Photo } from '../../lib/photo'
import type { Edits } from '../../lib/edits'
import { usePhotos } from '../../state/photoContext'
import { Filmstrip } from './Filmstrip'
import { LightPanel } from './panels/LightPanel'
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
  const { photos, updateEdits } = usePhotos()
  const pixels = usePreviewPixels(photo.blob)

  // Every panel reports changes for the open photo through this one function.
  const handleChange = (changes: Partial<Edits>) => updateEdits([photo.id], changes)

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

      <aside className={styles.sidebar} aria-label="Adjustments">
        <LightPanel edits={photo.edits} onChange={handleChange} />
      </aside>

      <div className={styles.filmstrip}>
        <Filmstrip photos={photos} currentId={photo.id} onSelect={onOpenPhoto} />
      </div>
    </div>
  )
}
