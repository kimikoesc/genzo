import type { Edits, Spot } from '../../../lib/edits'
import { framedSize } from '../../../lib/geometry'
import type { Histogram } from '../../../lib/pipeline/histogram'
import type { SourceImage } from '../../../lib/pipeline/types'
import { findSource } from '../../../lib/spots'
import { FittedFrame } from '../FittedFrame'
import { PreviewCanvas } from '../PreviewCanvas'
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
}

/**
 * Spot removal mode: the edited photo, fitted to the stage, with the spots'
 * circles on top. A click adds a spot with the current brush; its source is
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
}: SpotViewProps) {
  const framed = framedSize(pixels.width, pixels.height, edits)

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
    <FittedFrame aspect={framed.width / framed.height}>
      <PreviewCanvas pixels={pixels} edits={edits} label={label} onHistogram={onHistogram} />
      <SpotOverlay
        spots={edits.spots}
        selectedId={selectedId}
        onSelect={onSelect}
        onSpotsChange={onSpotsChange}
        onAdd={addSpot}
        source={pixels}
        geometry={edits}
      />
    </FittedFrame>
  )
}
