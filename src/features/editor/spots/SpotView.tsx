import type { Edits, Spot } from '../../../lib/edits'
import type { Histogram } from '../../../lib/pipeline/histogram'
import type { SourceImage } from '../../../lib/pipeline/types'
import { findSource } from '../../../lib/spots'
import { PreviewViewport } from '../PreviewViewport'
import type { ViewSync } from '../useViewSync'
import { SpotOverlay } from './SpotOverlay'
import type { SpotBrush, SpotsChangeHandler } from './spotBrush'

export interface SpotViewProps {
  pixels: SourceImage
  edits: Edits
  label: string
  brush: SpotBrush
  selectedId: string | null
  onSelect: (id: string | null) => void
  onSpotsChange: SpotsChangeHandler
  onHistogram?: (histogram: Histogram) => void
  /** Zoom and pan, shared with the other Develop views. */
  sync: ViewSync
}

/**
 * Spot removal mode: the edited photo, zoomable like the normal preview,
 * with the spots' circles on top. A click adds a spot with the current brush; its source is
 * picked automatically (findSource) and can then be dragged elsewhere.
 */
export function SpotView({
  pixels,
  edits,
  label,
  brush,
  selectedId,
  onSelect,
  onSpotsChange,
  onHistogram,
  sync,
}: SpotViewProps) {
  const addSpot = ({ x, y }: { x: number; y: number }) => {
    const target = { x, y, radius: brush.radius }
    const spot: Spot = {
      id: crypto.randomUUID(),
      ...target,
      ...findSource(pixels, target),
      mode: brush.mode,
    }
    onSpotsChange([...edits.spots, spot], true)
    onSelect(spot.id)
  }

  return (
    <PreviewViewport
      pixels={pixels}
      edits={edits}
      label={label}
      onHistogram={onHistogram}
      sync={sync}
      overlay={
        <SpotOverlay
          spots={edits.spots}
          selectedId={selectedId}
          onSelect={onSelect}
          onSpotsChange={onSpotsChange}
          onAdd={addSpot}
          source={pixels}
          geometry={edits}
        />
      }
    />
  )
}
