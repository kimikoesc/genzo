import { useState, type FormEvent } from 'react'
import { Button, IconButton, Panel } from '../../components/ui'
import type { Edits } from '../../lib/edits'
import type { Preset } from '../../lib/presets'
import type { Presets } from '../../hooks/usePresets'
import styles from './PresetsPanel.module.scss'

export interface PresetsPanelProps extends Presets {
  /** The open photo's edits, saved by "Save". */
  edits: Edits
  onApply: (preset: Preset) => void
}

/** Develop sidebar panel: save the current look as a preset, and apply or delete presets. */
export function PresetsPanel({
  presets,
  savePreset,
  deletePreset,
  edits,
  onApply,
}: PresetsPanelProps) {
  const [name, setName] = useState('')

  const handleSave = (event: FormEvent) => {
    event.preventDefault() // stay on the page; the form is only here so Enter saves
    if (!name.trim()) return
    savePreset(name, edits)
    setName('')
  }

  return (
    <Panel title="Presets">
      {presets.length === 0 ? (
        <p className={styles.empty}>Save this photo's look to use it on others.</p>
      ) : (
        <ul className={styles.list} aria-label="Presets">
          {presets.map((preset) => (
            <li key={preset.id} className={styles.item}>
              <Button variant="ghost" className={styles.apply} onClick={() => onApply(preset)}>
                {preset.name}
              </Button>
              <IconButton
                label={`Delete preset ${preset.name}`}
                onClick={() => {
                  if (window.confirm(`Delete the preset "${preset.name}"?`)) deletePreset(preset.id)
                }}
              >
                ×
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <form className={styles.save} onSubmit={handleSave}>
        <input
          className={styles.name}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Preset name"
          aria-label="Preset name"
          maxLength={40}
        />
        <Button type="submit" disabled={!name.trim()}>
          Save
        </Button>
      </form>
    </Panel>
  )
}
