import type { BrushStroke, Edits } from '../../../lib/edits'
import type { Histogram } from '../../../lib/pipeline/histogram'
import type { SourceImage } from '../../../lib/pipeline/types'
import { PreviewViewport } from '../PreviewViewport'
import type { ViewSync } from '../useViewSync'
import type { MaskBrush, MasksChangeHandler } from './maskBrush'
import { MaskOverlay } from './MaskOverlay'

export interface MaskViewProps {
  pixels: SourceImage
  edits: Edits
  label: string
  /** The mask being painted; without one, the photo is shown without a brush. */
  maskId: string | null
  brush: MaskBrush
  showMask: boolean
  picking: boolean
  onPick: (point: { x: number; y: number }) => void
  onMasksChange: MasksChangeHandler
  onHistogram?: (histogram: Histogram) => void
  /** Zoom and pan, shared with the other Develop views. */
  sync: ViewSync
}

/** Mask mode: the edited photo, zoomable like the normal preview, with the brush on top. */
export function MaskView({
  pixels,
  edits,
  label,
  maskId,
  brush,
  showMask,
  picking,
  onPick,
  onMasksChange,
  onHistogram,
  sync,
}: MaskViewProps) {
  const mask = edits.masks.find((m) => m.id === maskId)

  const changeStrokes = (strokes: BrushStroke[], separateStep: boolean) =>
    onMasksChange(
      edits.masks.map((m) => (m.id === maskId ? { ...m, strokes } : m)),
      separateStep,
    )

  return (
    <PreviewViewport
      pixels={pixels}
      edits={edits}
      label={label}
      onHistogram={onHistogram}
      sync={sync}
      overlay={
        mask && (
          <MaskOverlay
            mask={mask}
            brush={brush}
            showMask={showMask}
            picking={picking}
            onStrokesChange={changeStrokes}
            onPick={onPick}
            source={pixels}
            geometry={edits}
          />
        )
      }
    />
  )
}
