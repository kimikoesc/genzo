import type { ReactNode } from 'react'
import { BlobImage, Button, FilePickerButton } from '../../../components/ui'
import { DEFAULT_EDITS } from '../../../lib/edits'
import { imageFilesFrom } from '../../../lib/files'
import type { Photo } from '../../../lib/photo'
import type { PixelData } from '../../../lib/pipeline/types'
import { usePhotos } from '../../../state/photoContext'
import { PreviewCanvas } from '../PreviewCanvas'
import styles from './CompareView.module.scss'

export type CompareMode = 'before-after' | 'inspiration'

export interface CompareViewProps {
  photo: Photo
  pixels: PixelData
  mode: CompareMode
}

/**
 * Two photos side by side. The right side is always the edited photo; the
 * left side is either the untouched original (before/after) or a reference
 * "inspiration" photo whose look you are trying to match.
 */
export function CompareView({ photo, pixels, mode }: CompareViewProps) {
  return (
    <div className={styles.compare}>
      {mode === 'before-after' ? (
        <Pane label="Before">
          <PreviewCanvas
            pixels={pixels}
            edits={DEFAULT_EDITS}
            label={`Original ${photo.name}`}
            className={styles.media}
          />
        </Pane>
      ) : (
        <InspirationPane photo={photo} />
      )}
      <Pane label="After">
        <PreviewCanvas
          pixels={pixels}
          edits={photo.edits}
          label={`Edited ${photo.name}`}
          className={styles.media}
        />
      </Pane>
    </div>
  )
}

/** One labeled half of the compare view. */
function Pane({
  label,
  actions,
  children,
}: {
  label: string
  actions?: ReactNode
  children: ReactNode
}) {
  return (
    <section className={styles.pane} aria-label={label}>
      <header className={styles.header}>
        <span className={styles.label}>{label}</span>
        {actions}
      </header>
      <div className={styles.stage}>{children}</div>
    </section>
  )
}

/** Left pane in inspiration mode: shows the photo's reference image, or a prompt to add one. */
function InspirationPane({ photo }: { photo: Photo }) {
  const { setInspiration } = usePhotos()
  const pickInspiration = (files: FileList | null) => {
    const [file] = imageFilesFrom(files)
    if (file) setInspiration(photo.id, file)
  }

  if (!photo.inspirationBlob) {
    return (
      <Pane label="Inspiration">
        <div className={styles.empty}>
          <p>Add a photo whose look you want to match.</p>
          <FilePickerButton accept="image/*" onFiles={pickInspiration}>
            Add inspiration photo
          </FilePickerButton>
        </div>
      </Pane>
    )
  }

  return (
    <Pane
      label="Inspiration"
      actions={
        <div className={styles.actions}>
          <FilePickerButton variant="ghost" accept="image/*" onFiles={pickInspiration}>
            Replace
          </FilePickerButton>
          <Button variant="ghost" onClick={() => setInspiration(photo.id, undefined)}>
            Remove
          </Button>
        </div>
      }
    >
      <BlobImage blob={photo.inspirationBlob} alt="Inspiration" className={styles.media} />
    </Pane>
  )
}
