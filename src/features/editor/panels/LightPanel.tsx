import { Panel } from '../../../components/ui'
import { AdjustmentSliders } from './AdjustmentSliders'
import type { AdjustmentPanelProps, SliderConfig } from './sliderConfig'

const LIGHT_SLIDERS: SliderConfig[] = [
  {
    key: 'exposure',
    label: 'Exposure',
    min: -5,
    max: 5,
    step: 0.05,
    formatValue: (v) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2)),
  },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'highlights', label: 'Highlights', min: -100, max: 100 },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
  { key: 'whites', label: 'Whites', min: -100, max: 100 },
  { key: 'blacks', label: 'Blacks', min: -100, max: 100 },
]

/** Light adjustments: overall brightness and tonal ranges. */
export function LightPanel({ edits, onChange }: AdjustmentPanelProps) {
  return (
    <Panel title="Light">
      <AdjustmentSliders sliders={LIGHT_SLIDERS} edits={edits} onChange={onChange} />
    </Panel>
  )
}
