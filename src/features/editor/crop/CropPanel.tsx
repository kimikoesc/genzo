import { Button, IconButton, Panel, SegmentedControl } from '../../../components/ui'
import { centeredCrop, lockedRatio, presetPixelRatio, type AspectPreset } from '../../../lib/crop'
import type { Edits } from '../../../lib/edits'
import { FULL_CROP } from '../../../lib/geometry'
import { AdjustmentSliders } from '../panels/AdjustmentSliders'
import type { AdjustmentPanelProps } from '../panels/sliderConfig'
import styles from './CropPanel.module.scss'

export interface CropPanelProps extends AdjustmentPanelProps {
  cropping: boolean
  onCroppingChange: (cropping: boolean) => void
  aspect: AspectPreset
  onAspectChange: (aspect: AspectPreset) => void
  /** Width / height of the rotated photo, needed to turn presets into crop boxes. */
  frameAspect: number
}

const ASPECT_OPTIONS: { value: AspectPreset; label: string }[] = [
  { value: 'free', label: 'Free' },
  { value: 'original', label: 'Orig' },
  { value: '1:1', label: '1:1' },
  { value: '4:5', label: '4:5' },
  { value: '3:2', label: '3:2' },
  { value: '16:9', label: '16:9' },
]

type Rotation = Edits['rotation']

/** Crop & rotate controls: crop mode toggle, aspect lock, quarter turns and straighten. */
export function CropPanel({
  edits,
  onChange,
  cropping,
  onCroppingChange,
  aspect,
  onAspectChange,
  frameAspect,
}: CropPanelProps) {
  const handleAspectChange = (preset: AspectPreset) => {
    onAspectChange(preset)
    const ratio = lockedRatio(preset, frameAspect)
    const cropAspect = presetPixelRatio(preset, frameAspect) ?? undefined
    onChange(ratio === null ? { cropAspect } : { crop: centeredCrop(ratio), cropAspect })
  }

  // A quarter turn changes the frame's shape, so the old crop box no longer fits: reset it.
  const rotateBy = (quarterTurns: 1 | -1) => {
    const rotation = ((edits.rotation + quarterTurns * 90 + 360) % 360) as Rotation
    onChange({ rotation, crop: FULL_CROP, cropAspect: undefined })
  }

  return (
    <Panel title="Crop & Rotate">
      <Button
        variant={cropping ? 'primary' : 'secondary'}
        onClick={() => onCroppingChange(!cropping)}
      >
        {cropping ? 'Done' : 'Crop'}
      </Button>
      <SegmentedControl
        label="Aspect ratio"
        value={aspect}
        onChange={handleAspectChange}
        options={ASPECT_OPTIONS}
      />
      <div className={styles.row}>
        <IconButton label="Rotate left" onClick={() => rotateBy(-1)}>
          ↺
        </IconButton>
        <IconButton label="Rotate right" onClick={() => rotateBy(1)}>
          ↻
        </IconButton>
        <Button
          variant="ghost"
          className={styles.reset}
          onClick={() =>
            onChange({ crop: FULL_CROP, rotation: 0, straighten: 0, cropAspect: undefined })
          }
        >
          Reset crop
        </Button>
      </div>
      <AdjustmentSliders
        sliders={[
          {
            key: 'straighten',
            label: 'Straighten',
            min: -45,
            max: 45,
            step: 0.1,
            formatValue: (v) => `${v.toFixed(1)}°`,
          },
        ]}
        edits={edits}
        onChange={onChange}
      />
    </Panel>
  )
}
