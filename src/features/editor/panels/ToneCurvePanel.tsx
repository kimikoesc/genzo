import { useState } from 'react'
import { Button, Panel, SegmentedControl } from '../../../components/ui'
import { DEFAULT_EDITS, type CurveChannel, type CurvePoint } from '../../../lib/edits'
import type { AdjustmentPanelProps } from './sliderConfig'
import { ToneCurveEditor } from './ToneCurveEditor'

/** Line color per channel; RGB uses the normal text color so it works in both themes. */
const CHANNEL_COLORS: Record<CurveChannel, string> = {
  rgb: 'var(--color-text)',
  red: '#e5484d',
  green: '#46a758',
  blue: '#3e63dd',
}

/** Tone curve with a tab per channel (RGB, Red, Green, Blue). */
export function ToneCurvePanel({ edits, onChange }: AdjustmentPanelProps) {
  const [channel, setChannel] = useState<CurveChannel>('rgb')

  const setPoints = (points: CurvePoint[]) =>
    onChange({ curves: { ...edits.curves, [channel]: points } })

  return (
    <Panel title="Tone Curve">
      <SegmentedControl
        label="Curve channel"
        value={channel}
        onChange={setChannel}
        options={[
          { value: 'rgb', label: 'RGB' },
          { value: 'red', label: 'Red' },
          { value: 'green', label: 'Green' },
          { value: 'blue', label: 'Blue' },
        ]}
      />
      <ToneCurveEditor
        points={edits.curves[channel]}
        onChange={setPoints}
        color={CHANNEL_COLORS[channel]}
        label={`${channel.toUpperCase()} tone curve`}
      />
      <Button variant="ghost" onClick={() => setPoints(DEFAULT_EDITS.curves[channel])}>
        Reset {channel === 'rgb' ? 'RGB' : channel} curve
      </Button>
    </Panel>
  )
}
