import type { ReactNode } from 'react'
import styles from './Panel.module.scss'

export interface PanelProps {
  title: string
  children: ReactNode
  /** Whether the panel starts expanded. Defaults to true. */
  defaultOpen?: boolean
}

/**
 * Collapsible section for the editor sidebar (Light, Color, HSL...).
 * Uses native <details>/<summary>, so open/close needs no React state.
 */
export function Panel({ title, children, defaultOpen = true }: PanelProps) {
  return (
    <details className={styles.panel} open={defaultOpen}>
      <summary className={styles.summary}>{title}</summary>
      <div className={styles.body}>{children}</div>
    </details>
  )
}
