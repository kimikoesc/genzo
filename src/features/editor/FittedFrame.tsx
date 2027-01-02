import type { CSSProperties, ReactNode } from 'react'
import styles from './FittedFrame.module.scss'

/**
 * A box with the photo's aspect ratio, as large as fits in the stage. Crop
 * and spot removal draw their overlays on top of the photo inside it; since
 * the box has the photo's exact shape, the overlays' positions line up.
 */
export function FittedFrame({ aspect, children }: { aspect: number; children: ReactNode }) {
  return (
    <div className={styles.container}>
      <div className={styles.frame} style={{ '--aspect': aspect } as CSSProperties}>
        {children}
      </div>
    </div>
  )
}
