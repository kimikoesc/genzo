import { Panel } from '../../../components/ui'
import { AdjustmentSliders } from './AdjustmentSliders'
import type { AdjustmentPanelProps, SliderConfig } from './sliderConfig'

const DETAIL_SLIDERS: SliderConfig[] = [
  { key: 'sharpening', label: 'Sharpening', min: 0, max: 150 },
  { key: 'noiseReduction', label: 'Noise reduction', min: 0, max: 100 },
  { key: 'colorNoiseReduction', label: 'Color noise', min: 0, max: 100 },
]

/**
 * Sharpening and noise reduction. Their effect is fine-grained, so judge it
 * zoomed in to 1:1, as in Lightroom.
 */
export function DetailPanel({ edits, onChange }: AdjustmentPanelProps) {
  return (
    <Panel title="Detail" defaultOpen={false}>
      <AdjustmentSliders sliders={DETAIL_SLIDERS} edits={edits} onChange={onChange} />
    </Panel>
  )
}
