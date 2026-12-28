import styles from './SwatchPicker.module.scss'

export interface Swatch<T extends string> {
  value: T
  /** Read by screen readers and shown as a tooltip. */
  label: string
  /** Any CSS color, including var(--...). */
  color: string
}

export interface SwatchPickerProps<T extends string> {
  swatches: Swatch<T>[]
  value: T
  onChange: (value: T) => void
  /** Describes the group for screen readers, e.g. "Preview background". */
  label: string
}

/** Row of round color buttons; the selected one gets an accent ring. */
export function SwatchPicker<T extends string>({
  swatches,
  value,
  onChange,
  label,
}: SwatchPickerProps<T>) {
  return (
    <div className={styles.group} role="group" aria-label={label}>
      {swatches.map((swatch) => (
        <button
          key={swatch.value}
          type="button"
          className={styles.swatch}
          style={{ background: swatch.color }}
          aria-label={swatch.label}
          aria-pressed={swatch.value === value}
          title={swatch.label}
          onClick={() => onChange(swatch.value)}
        />
      ))}
    </div>
  )
}
