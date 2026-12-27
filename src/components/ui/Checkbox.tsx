import styles from './Checkbox.module.scss'

export interface CheckboxProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
  /** Hide the text but keep it for screen readers (e.g. the select box on a photo). */
  hideLabel?: boolean
  className?: string
}

/** Native checkbox with a themed accent color and a label. */
export function Checkbox({
  label,
  checked,
  onChange,
  hideLabel = false,
  className,
}: CheckboxProps) {
  return (
    <label className={[styles.checkbox, className].filter(Boolean).join(' ')}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={hideLabel ? styles.visuallyHidden : undefined}>{label}</span>
    </label>
  )
}
