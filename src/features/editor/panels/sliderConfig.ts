import type { Edits } from '../../../lib/edits'

/** Names of the Edits fields that hold a single number (exposure, contrast...). */
export type NumericEditKey = {
  [K in keyof Edits]-?: Edits[K] extends number ? K : never
}[keyof Edits]

/** Describes one slider. Panels list these instead of repeating <Slider> markup. */
export interface SliderConfig {
  key: NumericEditKey
  label: string
  min: number
  max: number
  step?: number
  trackBackground?: string
  formatValue?: (value: number) => string
}

/** Props every adjustment panel receives from the editor. */
export interface AdjustmentPanelProps {
  edits: Edits
  onChange: (changes: Partial<Edits>) => void
}

/** Shows positive values with a "+" like Lightroom: +25, 0, -10. */
export const formatSigned = (value: number) => (value > 0 ? `+${value}` : String(value))
