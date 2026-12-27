import type { ButtonHTMLAttributes } from 'react'
import styles from './IconButton.module.scss'

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: screen readers read it, and it shows as a tooltip on hover. */
  label: string
  /** Highlights the button, e.g. a toggled-on favorite. */
  active?: boolean
}

/** Square button that shows only an icon (passed as children). */
export function IconButton({ label, active = false, className, ...rest }: IconButtonProps) {
  const classes = [styles.iconButton, active && styles.active, className].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={label}
      className={classes}
      {...rest}
    />
  )
}
