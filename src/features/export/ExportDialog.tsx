import { useState } from 'react'
import { Button, Dialog, SegmentedControl, Slider } from '../../components/ui'
import { EXPORT_SIZES, type ExportSettings } from '../../lib/exportSettings'
import styles from './ExportDialog.module.scss'

export interface ExportDialogProps {
  /** How many photos will be exported, for the button text. */
  count: number
  /** Starting values: the settings used last time. */
  settings: ExportSettings
  onExport: (settings: ExportSettings) => void
  onCancel: () => void
}

/** SegmentedControl values must be strings, so sizes are stored as text here. */
const SIZE_OPTIONS = EXPORT_SIZES.map((size) => ({
  value: String(size),
  label: size === null ? 'Full' : `${size}px`,
}))

/** Asks for format, quality and size before exporting. */
export function ExportDialog({ count, settings, onExport, onCancel }: ExportDialogProps) {
  const [draft, setDraft] = useState(settings)
  const update = (changes: Partial<ExportSettings>) => setDraft((d) => ({ ...d, ...changes }))

  return (
    <Dialog
      title={`Export ${count === 1 ? '1 photo' : `${count} photos`}`}
      onSubmit={() => onExport(draft)}
      onClose={onCancel}
      actions={
        <>
          <Button variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="primary" type="submit">
            Export
          </Button>
        </>
      }
    >
      {/* Visible captions; the groups already carry the same text as their accessible name. */}
      <span className={styles.caption} aria-hidden="true">
        Format
      </span>
      <SegmentedControl
        label="Format"
        value={draft.format}
        onChange={(format) => update({ format })}
        options={[
          { value: 'jpeg', label: 'JPEG' },
          { value: 'png', label: 'PNG' },
        ]}
      />
      {/* PNG is lossless: nothing to choose. */}
      {draft.format === 'jpeg' && (
        <Slider
          label="Quality"
          min={50}
          max={100}
          value={draft.quality}
          defaultValue={92}
          onChange={(quality) => update({ quality })}
        />
      )}
      <span className={styles.caption} aria-hidden="true">
        Longest side
      </span>
      <SegmentedControl
        label="Longest side"
        value={String(draft.maxSize)}
        onChange={(size) => update({ maxSize: size === 'null' ? null : Number(size) })}
        options={SIZE_OPTIONS}
      />
    </Dialog>
  )
}
