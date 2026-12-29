import type { CSSProperties } from 'react'
import type { CropRect, Edits } from '../../../lib/edits'
import { FULL_CROP, rotatedSize } from '../../../lib/geometry'
import type { SourceImage } from '../../../lib/pipeline/types'
import { PreviewCanvas } from '../PreviewCanvas'
import { CropOverlay } from './CropOverlay'
import styles from './CropView.module.scss'

export interface CropViewProps {
  pixels: SourceImage
  edits: Edits
  label: string
  onCropChange: (crop: CropRect) => void
  /** Locked ratio in 0–1 frame units, or null for free-form. */
  ratio: number | null
}

/**
 * Crop mode: shows the whole rotated photo (crop not applied yet) with the
 * crop box on top, so the user can see what is being cut away.
 */
export function CropView({ pixels, edits, label, onCropChange, ratio }: CropViewProps) {
  const frame = rotatedSize(pixels.width, pixels.height, edits.rotation)

  return (
    <div className={styles.container}>
      {/* The frame keeps the photo's aspect ratio, so the overlay's % positions line up with it. */}
      <div
        className={styles.frame}
        style={{ '--aspect': frame.width / frame.height } as CSSProperties}
      >
        <PreviewCanvas
          pixels={pixels}
          edits={{ ...edits, crop: FULL_CROP }}
          label={label}
          className={styles.canvas}
        />
        <CropOverlay crop={edits.crop} onChange={onCropChange} ratio={ratio} />
      </div>
    </div>
  )
}
