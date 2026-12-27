import { useId, type CSSProperties } from 'react'
import styles from './Slider.module.scss'

export interface SliderProps {
  label: string
  value: number
  onChange: (value: number) => void
  min: number
  max: number
  step?: number
  /** Value restored on double-click (Lightroom behavior). Defaults to 0. */
  defaultValue?: number
  /** Optional CSS background for the track, e.g. a blue-to-yellow gradient for temperature. */
  trackBackground?: string
  /** Formats the number shown on the right. Defaults to the raw value. */
  formatValue?: (value: number) => string
}

/**
 * Labeled range slider used by every adjustment panel.
 * Built on the native <input type="range">, so keyboard and screen readers work for free.
 */
export function Slider({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
  defaultValue = 0,
  trackBackground,
  formatValue = String,
}: SliderProps) {
  const id = useId()

  return (
    <div className={styles.slider}>
      <div className={styles.header}>
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{formatValue(value)}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(defaultValue)}
        // Passed as a CSS variable so the SCSS track styles (incl. vendor selectors) can use it.
        // The cast is needed because React's CSSProperties type doesn't know custom properties.
        style={trackBackground ? ({ '--track-bg': trackBackground } as CSSProperties) : undefined}
      />
    </div>
  )
}
