import type { Preset } from '../../lib/presets'
import styles from './PresetSelect.module.scss'

export interface PresetSelectProps {
  presets: Preset[]
  onApply: (preset: Preset) => void
  disabled?: boolean
}

/**
 * "Apply preset…" dropdown for the Library toolbar, to give many photos the
 * same look at once. It always shows the placeholder: picking applies the
 * preset immediately instead of selecting a value.
 */
export function PresetSelect({ presets, onApply, disabled }: PresetSelectProps) {
  return (
    <select
      className={styles.select}
      aria-label="Apply preset"
      value=""
      disabled={disabled || presets.length === 0}
      title={presets.length === 0 ? 'Save a preset in Develop first' : undefined}
      onChange={(event) => {
        const preset = presets.find((p) => p.id === event.target.value)
        if (preset) onApply(preset)
      }}
    >
      <option value="" disabled>
        Apply preset…
      </option>
      {presets.map((preset) => (
        <option key={preset.id} value={preset.id}>
          {preset.name}
        </option>
      ))}
    </select>
  )
}
