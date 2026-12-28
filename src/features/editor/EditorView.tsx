import { useState } from 'react'
import { lockedRatio, type AspectPreset } from '../../lib/crop'
import type { Edits } from '../../lib/edits'
import { rotatedSize } from '../../lib/geometry'
import type { Photo } from '../../lib/photo'
import { usePhotos } from '../../state/photoContext'
import { CropPanel } from './crop/CropPanel'
import { CropView } from './crop/CropView'
import { Filmstrip } from './Filmstrip'
import { ColorPanel } from './panels/ColorPanel'
import { EffectsPanel } from './panels/EffectsPanel'
import { HslPanel } from './panels/HslPanel'
import { LightPanel } from './panels/LightPanel'
import { ToneCurvePanel } from './panels/ToneCurvePanel'
import { WhiteBalancePanel } from './panels/WhiteBalancePanel'
import { PreviewViewport } from './PreviewViewport'
import { usePreviewPixels } from './usePreviewPixels'
import styles from './EditorView.module.scss'

export interface EditorViewProps {
  /** The photo being developed. */
  photo: Photo
  /** Called when another photo is picked in the filmstrip. */
  onSelectPhoto: (id: string) => void
}

/**
 * The Develop screen: photo preview in the middle, adjustment panels on the
 * right and a filmstrip carousel of all photos at the bottom.
 */
export function EditorView({ photo, onSelectPhoto }: EditorViewProps) {
  const { photos, updateEdits } = usePhotos()
  const pixels = usePreviewPixels(photo.blob)

  // Every panel reports changes for the open photo through this one function.
  const handleChange = (changes: Partial<Edits>) => updateEdits([photo.id], changes)

  // Crop mode belongs to one photo: storing its id means picking another photo
  // in the filmstrip leaves crop mode automatically, without an effect.
  const [croppingId, setCroppingId] = useState<string | null>(null)
  const cropping = croppingId === photo.id
  const [aspect, setAspect] = useState<AspectPreset>('free')

  const frame = pixels && rotatedSize(pixels.width, pixels.height, photo.edits.rotation)
  const frameAspect = frame ? frame.width / frame.height : 1

  return (
    <div className={styles.editor}>
      <div className={styles.canvasArea}>
        {pixels && cropping ? (
          <CropView
            pixels={pixels}
            edits={photo.edits}
            label={`Cropping ${photo.name}`}
            onCropChange={(crop) => handleChange({ crop })}
            ratio={lockedRatio(aspect, frameAspect)}
          />
        ) : pixels ? (
          // key: a new photo starts back at "Fit" zoom.
          <PreviewViewport
            key={photo.id}
            pixels={pixels}
            edits={photo.edits}
            label={`Edited ${photo.name}`}
          />
        ) : (
          <p className={styles.loading}>Loading…</p>
        )}
      </div>

      <aside className={styles.sidebar} aria-label="Adjustments">
        <h2 className={styles.name}>{photo.name}</h2>
        <CropPanel
          edits={photo.edits}
          onChange={handleChange}
          cropping={cropping}
          onCroppingChange={(on) => setCroppingId(on ? photo.id : null)}
          aspect={aspect}
          onAspectChange={setAspect}
          frameAspect={frameAspect}
        />
        <WhiteBalancePanel edits={photo.edits} onChange={handleChange} />
        <LightPanel edits={photo.edits} onChange={handleChange} />
        <ToneCurvePanel edits={photo.edits} onChange={handleChange} />
        <ColorPanel edits={photo.edits} onChange={handleChange} />
        <HslPanel edits={photo.edits} onChange={handleChange} />
        <EffectsPanel edits={photo.edits} onChange={handleChange} />
      </aside>

      <div className={styles.filmstrip}>
        <Filmstrip photos={photos} currentId={photo.id} onSelect={onSelectPhoto} />
      </div>
    </div>
  )
}
