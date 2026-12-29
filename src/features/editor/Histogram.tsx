import { useMemo } from 'react'
import { histogramPaths, type Histogram as HistogramData } from '../../lib/pipeline/histogram'
import styles from './Histogram.module.scss'

const HEIGHT = 64

export interface HistogramProps {
  /** Null until the first render of the photo is ready. */
  histogram: HistogramData | null
}

/**
 * How the edited photo's pixels spread from shadows (left) to highlights
 * (right), per color channel. Where channels overlap the colors mix, so
 * areas all three share look neutral, like in Lightroom.
 */
export function Histogram({ histogram }: HistogramProps) {
  const paths = useMemo(() => histogram && histogramPaths(histogram, HEIGHT), [histogram])
  return (
    <svg
      className={styles.histogram}
      viewBox={`0 0 256 ${HEIGHT}`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Histogram"
    >
      {paths && (
        <>
          <path className={styles.red} d={paths.red} />
          <path className={styles.green} d={paths.green} />
          <path className={styles.blue} d={paths.blue} />
        </>
      )}
    </svg>
  )
}
