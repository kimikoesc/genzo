import styles from './Logo.module.scss'

/**
 * The genzo mark and wordmark. The mark is the same heavy "g" as the favicon
 * (public/favicon.svg), drawn with theme colors so it follows light/dark mode.
 */
export function Logo() {
  return (
    <span className={styles.logo}>
      <svg className={styles.mark} viewBox="0 0 64 64" aria-hidden="true">
        <rect className={styles.tile} width="64" height="64" rx="14" />
        <g className={styles.glyph} fill="none" strokeWidth="8" strokeLinecap="round">
          <circle cx="32" cy="25" r="10" />
          <path d="M42 15V38Q42 49 31 49Q25 49 22 45" />
        </g>
      </svg>
      <span className={styles.wordmark}>genzo</span>
    </span>
  )
}
