import type { HTMLAttributes } from 'react'
import styles from './Badge.module.scss'

/**
 * A tiny label laid over a photo, like "RAW" or a favorite star. Readable on
 * any photo (dark background in both themes) and ignores clicks, so the photo
 * underneath still gets them. Position it with `className`.
 */
export function Badge({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={[styles.badge, className].filter(Boolean).join(' ')} {...rest} />
}
