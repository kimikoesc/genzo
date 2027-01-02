import { Panel } from '../../../components/ui'
import { AdjustmentSliders } from './AdjustmentSliders'
import {
  TEMPERATURE_TRACK,
  TINT_TRACK,
  type AdjustmentPanelProps,
  type SliderConfig,
} from './sliderConfig'

// The gradient tracks show which way each slider shifts the colors.
const WHITE_BALANCE_SLIDERS: SliderConfig[] = [
  {
    key: 'temperature',
    label: 'Temp',
    min: -100,
    max: 100,
    trackBackground: TEMPERATURE_TRACK,
  },
  {
    key: 'tint',
    label: 'Tint',
    min: -100,
    max: 100,
    trackBackground: TINT_TRACK,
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
