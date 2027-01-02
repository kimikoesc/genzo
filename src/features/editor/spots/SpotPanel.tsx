import { Button, Panel, SegmentedControl, Slider } from '../../../components/ui'
import type { Spot } from '../../../lib/edits'
import { DEFAULT_SPOT_BRUSH, type SpotBrush, type SpotsChangeHandler } from './spotBrush'
import styles from './SpotPanel.module.scss'

export interface SpotPanelProps {
  spots: Spot[]
  onSpotsChange: SpotsChangeHandler
  active: boolean
  onActiveChange: (active: boolean) => void
  brush: SpotBrush
  onBrushChange: (brush: SpotBrush) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
}

const MODE_OPTIONS: { value: Spot['mode']; label: string }[] = [
  { value: 'heal', label: 'Heal' },
  { value: 'clone', label: 'Clone' },
]

/**
 * Spot removal controls. Size and type set the brush for new spots and, when
 * a spot is selected, change that spot too, like Lightroom.
 */
export function SpotPanel({
  spots,
  onSpotsChange,
  active,
  onActiveChange,
  brush,
  onBrushChange,
  selectedId,
  onSelect,
}: SpotPanelProps) {
  const selected = spots.find((s) => s.id === selectedId)

  const changeBrush = (changes: Partial<SpotBrush>) => {
    onBrushChange({ ...brush, ...changes })
    if (selected) onSpotsChange(spots.map((s) => (s === selected ? { ...s, ...changes } : s)))
  }

  return (
    <Panel title="Spot Removal">
      <Button variant={active ? 'primary' : 'secondary'} onClick={() => onActiveChange(!active)}>
        {active ? 'Done' : 'Remove spots'}
      </Button>
      {active && (
        <p className={styles.hint}>
          Click a spot on the photo to remove it. Drag the dashed circle to choose where to copy
          from.
        </p>
      )}
      <SegmentedControl
        label="Spot type"
        value={selected?.mode ?? brush.mode}
        onChange={(mode) => changeBrush({ mode })}
        options={MODE_OPTIONS}
      />
      <Slider
        label="Size"
        value={(selected?.radius ?? brush.radius) * 100}
        onChange={(size) => changeBrush({ radius: size / 100 })}
        min={0.5}
        max={10}
        step={0.1}
        defaultValue={DEFAULT_SPOT_BRUSH.radius * 100}
        formatValue={(v) => `${v.toFixed(1)}%`}
      />
      <div className={styles.row}>
        <span className={styles.count}>
          {spots.length === 1 ? '1 spot' : `${spots.length} spots`}
        </span>
        <Button
          variant="ghost"
          disabled={!selected}
          onClick={() => {
            onSpotsChange(
              spots.filter((s) => s !== selected),
              true,
            )
            onSelect(null)
          }}
        >
          Delete spot
        </Button>
        <Button
          variant="ghost"
          disabled={spots.length === 0}
          onClick={() => {
            onSpotsChange([], true)
            onSelect(null)
          }}
        >
          Clear all
        </Button>
      </div>
    </Panel>
  )
}
