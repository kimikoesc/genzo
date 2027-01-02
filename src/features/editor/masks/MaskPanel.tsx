import {
  Button,
  Checkbox,
  IconButton,
  Panel,
  SegmentedControl,
  Slider,
} from '../../../components/ui'
import type { LocalAdjustments, Mask } from '../../../lib/edits'
import { createMask } from '../../../lib/masks'
import { TEMPERATURE_TRACK, TINT_TRACK } from '../panels/sliderConfig'
import { DEFAULT_MASK_BRUSH, type MaskBrush, type MasksChangeHandler } from './maskBrush'
import styles from './MaskPanel.module.scss'

export interface MaskPanelProps {
  masks: Mask[]
  onMasksChange: MasksChangeHandler
  /** Mask mode is on: the brush paints on the photo. */
  active: boolean
  onActiveChange: (active: boolean) => void
  selectedId: string | null
  onSelect: (id: string | null) => void
  brush: MaskBrush
  onBrushChange: (brush: MaskBrush) => void
  showMask: boolean
  onShowMaskChange: (show: boolean) => void
  /** Match lighting is waiting for a click on the reference area. */
  picking: boolean
  onPickingChange: (picking: boolean) => void
}

const ADJUSTMENT_SLIDERS: {
  key: keyof LocalAdjustments
  label: string
  min: number
  max: number
  step?: number
  trackBackground?: string
  formatValue?: (v: number) => string
}[] = [
  // Only shown once a lit reference has been picked (see Match lighting).
  { key: 'lighting', label: 'Match lighting', min: 0, max: 100 },
  {
    key: 'exposure',
    label: 'Exposure',
    min: -4,
    max: 4,
    step: 0.01,
    formatValue: (v) => v.toFixed(2),
  },
  { key: 'contrast', label: 'Contrast', min: -100, max: 100 },
  { key: 'shadows', label: 'Shadows', min: -100, max: 100 },
  { key: 'temperature', label: 'Temp', min: -100, max: 100, trackBackground: TEMPERATURE_TRACK },
  { key: 'tint', label: 'Tint', min: -100, max: 100, trackBackground: TINT_TRACK },
  { key: 'saturation', label: 'Saturation', min: -100, max: 100 },
]

const BRUSH_MODES = [
  { value: 'paint', label: 'Paint' },
  { value: 'erase', label: 'Erase' },
] as const

/**
 * Brush masks: paint an area, then adjust it on its own, e.g. lift a shadow.
 * "Match lighting" brings the painted area's light and color to a well-lit
 * area you click, keeping its texture (see lib/masks.ts).
 */
export function MaskPanel({
  masks,
  onMasksChange,
  active,
  onActiveChange,
  selectedId,
  onSelect,
  brush,
  onBrushChange,
  showMask,
  onShowMaskChange,
  picking,
  onPickingChange,
}: MaskPanelProps) {
  const selected = masks.find((m) => m.id === selectedId)

  const addMask = () => {
    const mask = createMask()
    onMasksChange([...masks, mask], true)
    onSelect(mask.id)
    onActiveChange(true)
  }
  const removeMask = (id: string) => {
    onMasksChange(
      masks.filter((m) => m.id !== id),
      true,
    )
    if (id === selectedId) onSelect(null)
  }
  const adjust = (changes: Partial<LocalAdjustments>) => {
    if (!selected) return
    onMasksChange(
      masks.map((m) =>
        m === selected ? { ...m, adjustments: { ...m.adjustments, ...changes } } : m,
      ),
    )
  }
  const brushSlider = (key: 'radius' | 'feather', label: string, [min, max]: [number, number]) => (
    <Slider
      label={label}
      value={brush[key] * 100}
      onChange={(v) => onBrushChange({ ...brush, [key]: v / 100 })}
      min={min}
      max={max}
      step={key === 'radius' ? 0.5 : 1}
      defaultValue={DEFAULT_MASK_BRUSH[key] * 100}
      formatValue={(v) => `${v.toFixed(key === 'radius' ? 1 : 0)}%`}
    />
  )

  return (
    <Panel title="Masks">
      <div className={styles.row}>
        <Button variant="secondary" onClick={addMask}>
          New brush mask
        </Button>
        {active && (
          <Button variant="primary" className={styles.done} onClick={() => onActiveChange(false)}>
            Done
          </Button>
        )}
      </div>

      {masks.length > 0 && (
        <ul className={styles.list} aria-label="Masks">
          {masks.map((mask, index) => (
            <li key={mask.id} className={styles.item}>
              <button
                type="button"
                className={styles.name}
                aria-pressed={mask.id === selectedId}
                onClick={() => {
                  onSelect(mask.id)
                  onActiveChange(true)
                }}
              >
                Mask {index + 1}
              </button>
              <IconButton label={`Delete mask ${index + 1}`} onClick={() => removeMask(mask.id)}>
                ×
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      {selected && active && (
        <>
          <SegmentedControl
            label="Brush"
            value={brush.erase ? 'erase' : 'paint'}
            onChange={(mode) => onBrushChange({ ...brush, erase: mode === 'erase' })}
            options={[...BRUSH_MODES]}
          />
          {brushSlider('radius', 'Brush size', [0.5, 25])}
          {brushSlider('feather', 'Feather', [0, 100])}
          <Checkbox label="Show mask" checked={showMask} onChange={onShowMaskChange} />
          <Button
            variant={picking ? 'primary' : 'secondary'}
            disabled={selected.strokes.length === 0}
            onClick={() => onPickingChange(!picking)}
          >
            {picking
              ? 'Click a well-lit area…'
              : selected.reference
                ? 'Pick another lit area'
                : 'Match lighting'}
          </Button>
          <p className={styles.hint}>
            Paint over a shadow, then use Match lighting and click a lit part of the same surface.
          </p>
        </>
      )}

      {selected &&
        ADJUSTMENT_SLIDERS.filter(({ key }) => key !== 'lighting' || selected.reference).map(
          ({ key, ...slider }) => (
            <Slider
              key={key}
              {...slider}
              value={selected.adjustments[key]}
              onChange={(value) => adjust({ [key]: value })}
            />
          ),
        )}
    </Panel>
  )
}
