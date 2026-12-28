import { Panel } from '../../../components/ui'
import { AdjustmentSliders } from './AdjustmentSliders'
import type { AdjustmentPanelProps, SliderConfig } from './sliderConfig'

// Gray-to-color tracks hint that left removes color and right adds it.
const COLOR_SLIDERS: SliderConfig[] = [
  {
    key: 'vibrance',
    label: 'Vibrance',
    min: -100,
    max: 100,
    trackBackground: 'linear-gradient(to right, #8a8a8a, #c9a26b)',
  },
  {
    key: 'saturation',
    label: 'Saturation',
    min: -100,
    max: 100,
    trackBackground: 'linear-gradient(to right, #8a8a8a, #e0453a)',
  },
]

/** Color intensity: vibrance (gentle, protects vivid colors) and saturation (uniform). */
export function ColorPanel({ edits, onChange }: AdjustmentPanelProps) {
  return (
    <Panel title="Color">
      <AdjustmentSliders sliders={COLOR_SLIDERS} edits={edits} onChange={onChange} />
    </Panel>
  )
}
