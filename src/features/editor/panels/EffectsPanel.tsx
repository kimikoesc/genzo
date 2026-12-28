import { Panel } from '../../../components/ui'
import { AdjustmentSliders } from './AdjustmentSliders'
import type { AdjustmentPanelProps, SliderConfig } from './sliderConfig'

const EFFECTS_SLIDERS: SliderConfig[] = [
  { key: 'clarity', label: 'Clarity', min: -100, max: 100 },
  { key: 'vignette', label: 'Vignette', min: -100, max: 100 },
  { key: 'grain', label: 'Grain', min: 0, max: 100 },
]

/** Finishing effects: local contrast (clarity), edge darkening (vignette) and film grain. */
export function EffectsPanel({ edits, onChange }: AdjustmentPanelProps) {
  return (
    <Panel title="Effects">
      <AdjustmentSliders sliders={EFFECTS_SLIDERS} edits={edits} onChange={onChange} />
    </Panel>
  )
}
