import { useState, type ReactNode } from 'react'
import { Button } from '../../../components/ui'
import { DEFAULT_EDITS } from '../../../lib/edits'
import type { Photo } from '../../../lib/photo'
import type { PixelData } from '../../../lib/pipeline/types'
import { usePhotos } from '../../../state/photoContext'
import { PhotoThumbnail } from '../../export/PhotoThumbnail'
import { PreviewCanvas } from '../PreviewCanvas'
import { usePreviewPixels } from '../usePreviewPixels'
import styles from './CompareView.module.scss'

export type CompareMode = 'before-after' | 'inspiration'

export interface CompareViewProps {
  photo: Photo
  pixels: PixelData
  mode: CompareMode
}

/**
 * Two photos side by side. The right side is always the edited photo; the
 * left side is either the untouched original (before/after) or another
 * library photo, with its edits, whose look you are trying to match.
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

/**
 * Left pane in inspiration mode: the chosen library photo, or a picker to
 * choose one. Any photo in the library except this one can be the inspiration.
 */
function InspirationPane({ photo }: { photo: Photo }) {
  const { photos, setInspiration } = usePhotos()
  const [picking, setPicking] = useState(false)
  const inspiration = photos.find((p) => p.id === photo.inspirationId)

  if (!inspiration || picking) {
    const choose = (id: string) => {
      setInspiration(photo.id, id)
      setPicking(false)
    }
    const candidates = photos.filter((p) => p.id !== photo.id)
    return (
      <Pane
        label="Choose inspiration"
        actions={
          inspiration && (
            <div className={styles.actions}>
              <Button variant="ghost" onClick={() => setPicking(false)}>
                Cancel
              </Button>
            </div>
          )
        }
      >
        {candidates.length === 0 ? (
          <div className={styles.empty}>
            <p>Upload another photo to use it as inspiration.</p>
          </div>
        ) : (
          <div className={styles.picker} role="group" aria-label="Library photos">
            {candidates.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                className={styles.pickerItem}
                aria-pressed={candidate.id === photo.inspirationId}
                title={candidate.name}
                onClick={() => choose(candidate.id)}
              >
                <PhotoThumbnail photo={candidate} className={styles.pickerImage} />
              </button>
            ))}
          </div>
        )}
      </Pane>
    )
  }

  return (
    <Pane
      label="Inspiration"
      actions={
        <div className={styles.actions}>
          <Button variant="ghost" onClick={() => setPicking(true)}>
            Change
          </Button>
          <Button variant="ghost" onClick={() => setInspiration(photo.id, undefined)}>
            Remove
          </Button>
        </div>
      }
    >
      <InspirationPreview photo={inspiration} />
    </Pane>
  )
}

/** The inspiration photo rendered with its own edits, like the main preview. */
function InspirationPreview({ photo }: { photo: Photo }) {
  const pixels = usePreviewPixels(photo.blob)
  if (!pixels) return <p className={styles.empty}>Loading…</p>
  return (
    <PreviewCanvas
      pixels={pixels}
      edits={photo.edits}
      label={`Inspiration: ${photo.name}`}
      className={styles.media}
    />
  )
}
