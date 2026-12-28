import { Panel } from '../../../components/ui'
import { AdjustmentSliders } from './AdjustmentSliders'
import type { AdjustmentPanelProps, SliderConfig } from './sliderConfig'

// The gradient tracks show which way each slider shifts the colors.
const WHITE_BALANCE_SLIDERS: SliderConfig[] = [
  {
    key: 'temperature',
    label: 'Temp',
    min: -100,
    max: 100,
    trackBackground: 'linear-gradient(to right, #3d7bd9, #d8d8d8, #e0b43a)',
  },
  {
    key: 'tint',
    label: 'Tint',
    min: -100,
    max: 100,
    trackBackground: 'linear-gradient(to right, #4caf50, #d8d8d8, #c04cc0)',
  },
]

/** White balance: fixes color casts (temperature: blue ↔ yellow, tint: green ↔ magenta). */
export function WhiteBalancePanel({ edits, onChange }: AdjustmentPanelProps) {
  return (
    <Panel title="White Balance">
      <AdjustmentSliders sliders={WHITE_BALANCE_SLIDERS} edits={edits} onChange={onChange} />
    </Panel>
  )
}
