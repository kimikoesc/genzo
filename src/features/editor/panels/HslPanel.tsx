import { useState } from 'react'
import { Panel, SegmentedControl, Slider } from '../../../components/ui'
import { HSL_BANDS, type HslAdjustment, type HslBand } from '../../../lib/edits'
import { formatSigned, type AdjustmentPanelProps } from './sliderConfig'

type HslMode = keyof HslAdjustment // 'hue' | 'saturation' | 'luminance'

/** Swatch color for each band, used to draw the slider tracks. */
const BAND_COLORS: Record<HslBand, string> = {
  red: '#e5484d',
  orange: '#f08c2e',
  yellow: '#f2d33a',
  green: '#46a758',
  aqua: '#3bb7c4',
  blue: '#3e63dd',
  purple: '#8e4ec6',
  magenta: '#d6409f',
}

/**
 * Track for one band's slider, showing what dragging does:
 * hue = toward the neighboring colors, saturation = gray to full color,
 * luminance = dark to light.
 */
function trackFor(mode: HslMode, band: HslBand): string {
  const color = BAND_COLORS[band]
  if (mode === 'saturation') return `linear-gradient(to right, #8a8a8a, ${color})`
  if (mode === 'luminance') return `linear-gradient(to right, #111, ${color}, #fff)`
  const i = HSL_BANDS.indexOf(band)
  const previous = BAND_COLORS[HSL_BANDS[(i + HSL_BANDS.length - 1) % HSL_BANDS.length]]
  const next = BAND_COLORS[HSL_BANDS[(i + 1) % HSL_BANDS.length]]
  return `linear-gradient(to right, ${previous}, ${color}, ${next})`
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1)

/**
 * HSL: per-color adjustments. A tab picks Hue, Saturation or Luminance, then
 * one slider per color band edits that property.
 */
export function HslPanel({ edits, onChange }: AdjustmentPanelProps) {
  const [mode, setMode] = useState<HslMode>('hue')

  // edits.hsl is nested, so build a new object with only this band and property changed.
  const setBandValue = (band: HslBand, value: number) =>
    onChange({ hsl: { ...edits.hsl, [band]: { ...edits.hsl[band], [mode]: value } } })

  return (
    <Panel title="HSL">
      <SegmentedControl
        label="HSL property"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'hue', label: 'Hue' },
          { value: 'saturation', label: 'Saturation' },
          { value: 'luminance', label: 'Luminance' },
        ]}
      />
      {HSL_BANDS.map((band) => (
        <Slider
          key={band}
          label={capitalize(band)}
          value={edits.hsl[band][mode]}
          onChange={(value) => setBandValue(band, value)}
          min={-100}
          max={100}
          trackBackground={trackFor(mode, band)}
          formatValue={formatSigned}
        />
      ))}
    </Panel>
  )
}
