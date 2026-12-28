import type { CurvePoint } from '../edits'

/** Curve points are stored in 0–255 (like Lightroom's UI); the pipeline works in 0–1. */
const SCALE = 255

/** True for the default straight line from (0, 0) to (255, 255). */
export function isIdentityCurve(points: CurvePoint[]): boolean {
  return (
    points.length === 2 &&
    points[0].x === 0 &&
    points[0].y === 0 &&
    points[1].x === SCALE &&
    points[1].y === SCALE
  )
}

/**
 * Turns control points into a smooth curve function (input 0–1 → output 0–1).
 *
 * Uses monotone cubic interpolation (Fritsch–Carlson). A plain spline can
 * "overshoot": bulge above or below the points between them, which on a tone
 * curve means unexpected clipping or tone reversals. The monotone version only
 * moves between neighboring points' values, so the curve always looks the way
 * the points suggest.
 *
 * @param points sorted by x, at least 2, in 0–255 units.
 */
export function createCurve(points: CurvePoint[]): (x: number) => number {
  const xs = points.map((p) => p.x / SCALE)
  const ys = points.map((p) => p.y / SCALE)
  const n = xs.length

  // Slope of the straight line between each pair of neighboring points.
  const secants: number[] = []
  for (let i = 0; i < n - 1; i++) secants.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))

  // Tangent (slope) at each point: the average of the slopes on either side,
  // or flat (0) at a peak or valley so the curve can't overshoot it.
  const tangents = xs.map((_, i) => {
    if (i === 0) return secants[0]
    if (i === n - 1) return secants[n - 2]
    const [left, right] = [secants[i - 1], secants[i]]
    return left * right <= 0 ? 0 : (left + right) / 2
  })

  // Fritsch–Carlson step: shrink tangents that are too steep for their segment.
  for (let i = 0; i < n - 1; i++) {
    if (secants[i] === 0) {
      tangents[i] = 0
      tangents[i + 1] = 0
      continue
    }
    const a = tangents[i] / secants[i]
    const b = tangents[i + 1] / secants[i]
    const length = a * a + b * b
    if (length > 9) {
      const shrink = 3 / Math.sqrt(length)
      tangents[i] = shrink * a * secants[i]
      tangents[i + 1] = shrink * b * secants[i]
    }
  }

  return (x) => {
    if (x <= xs[0]) return ys[0]
    if (x >= xs[n - 1]) return ys[n - 1]

    let i = 0
    while (x > xs[i + 1]) i++ // find the segment containing x (curves have few points)

    // Cubic Hermite interpolation between point i and i + 1.
    const width = xs[i + 1] - xs[i]
    const t = (x - xs[i]) / width
    const t2 = t * t
    const t3 = t2 * t
    return (
      (2 * t3 - 3 * t2 + 1) * ys[i] +
      (t3 - 2 * t2 + t) * width * tangents[i] +
      (-2 * t3 + 3 * t2) * ys[i + 1] +
      (t3 - t2) * width * tangents[i + 1]
    )
  }
}
