import { Slider } from '../../../components/ui'
import { DEFAULT_EDITS, type Edits } from '../../../lib/edits'
import { formatSigned, type SliderConfig } from './sliderConfig'

export interface AdjustmentSlidersProps {
  sliders: SliderConfig[]
  edits: Edits
  onChange: (changes: Partial<Edits>) => void
}

/**
 * Renders a list of sliders bound to Edits fields. Double-clicking a slider
 * resets it to its value in DEFAULT_EDITS. Shared by every adjustment panel.
 */
export function AdjustmentSliders({ sliders, edits, onChange }: AdjustmentSlidersProps) {
  return sliders.map(({ key, ...config }) => (
    <Slider
      key={key}
      value={edits[key]}
      defaultValue={DEFAULT_EDITS[key]}
      onChange={(value) => onChange({ [key]: value })}
      // A + sign only means something on sliders that also go negative.
      formatValue={config.min < 0 ? formatSigned : String}
      {...config}
    />
  ))
}
