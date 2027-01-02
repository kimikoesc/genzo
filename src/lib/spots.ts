import type { Spot } from './edits'
import { isFloatImage, type SourceImage } from './pipeline/types'

/**
 * Spot removal: covers small areas (dust, blemishes, stray hairs) with pixels
 * copied from elsewhere in the photo. Runs on the original pixels, before
 * crop, rotation and the color pipeline, like Lightroom's spot removal.
 */

/** Outer share of the radius where a spot fades into the photo, so its edge doesn't show. */
const FEATHER = 0.3
/** Points sampled around a spot's edge to measure how its surroundings differ from the source's. */
const RING_POINTS = 32

/** Returns a copy of the image with the spots applied in order, or the image itself when there are none. */
export function applySpots<T extends SourceImage>(image: T, spots: Spot[]): T {
  if (spots.length === 0) return image
  const out = { data: image.data.slice(), width: image.width, height: image.height } as T
  const channels = isFloatImage(image) ? 3 : 4 // 8-bit pixels also carry alpha, left as is
  for (const spot of spots) applySpot(out.data, image.width, image.height, channels, spot)
  return out
}

type Pixels = SourceImage['data']

/** Average of the 3×3 pixels around (x, y) in one channel: less sensitive to noise than one pixel. */
function sampleAround(
  data: Pixels,
  width: number,
  height: number,
  channels: number,
  x: number,
  y: number,
  channel: number,
): number {
  const cx = Math.round(x)
  const cy = Math.round(y)
  let sum = 0
  for (let dy = -1; dy <= 1; dy++) {
    const py = Math.min(height - 1, Math.max(0, cy + dy))
    for (let dx = -1; dx <= 1; dx++) {
      const px = Math.min(width - 1, Math.max(0, cx + dx))
      sum += data[(py * width + px) * channels + channel]
    }
  }
  return sum / 9
}

/**
 * Covers one spot, in place.
 *
 * Clone copies the source circle as is. Heal adds a smooth correction to it:
 * around the edge, the difference between the target's surroundings and the
 * source's is measured at RING_POINTS points. Each pixel inside gets the
 * difference of the nearest edge direction, fading toward the average
 * difference at the center. The texture comes from the source; color and
 * brightness blend into the target's surroundings. (Lightroom solves this
 * exactly with a Poisson equation; this approximation is fast and close.)
 */
function applySpot(data: Pixels, width: number, height: number, channels: number, spot: Spot) {
  const radius = spot.radius * Math.max(width, height)
  if (radius < 0.5) return
  const cx = spot.x * width
  const cy = spot.y * height
  // Whole-pixel offset: copying pixels 1:1 keeps the source's texture sharp.
  const dx = Math.round((spot.sourceX - spot.x) * width)
  const dy = Math.round((spot.sourceY - spot.y) * height)
  const heal = spot.mode === 'heal'

  // Heal: target minus source around the edge, per direction and on average.
  const ring = new Float32Array(RING_POINTS * 3)
  const mean = [0, 0, 0]
  if (heal) {
    for (let k = 0; k < RING_POINTS; k++) {
      const angle = (2 * Math.PI * k) / RING_POINTS
      const x = cx + radius * Math.cos(angle)
      const y = cy + radius * Math.sin(angle)
      for (let c = 0; c < 3; c++) {
        const target = sampleAround(data, width, height, channels, x, y, c)
        const source = sampleAround(data, width, height, channels, x + dx, y + dy, c)
        ring[k * 3 + c] = target - source
        mean[c] += (target - source) / RING_POINTS
      }
    }
  }

  // The new pixels go into a separate patch first: the source may overlap
  // the target, and must be read before any of it is overwritten.
  const x0 = Math.max(0, Math.floor(cx - radius))
  const x1 = Math.min(width - 1, Math.ceil(cx + radius))
  const y0 = Math.max(0, Math.floor(cy - radius))
  const y1 = Math.min(height - 1, Math.ceil(cy + radius))
  const patchWidth = x1 - x0 + 1
  const patch = new Float32Array(patchWidth * (y1 - y0 + 1) * 3)
  const alpha = new Float32Array(patchWidth * (y1 - y0 + 1))

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const ex = x + 0.5 - cx
      const ey = y + 0.5 - cy
      const distance = Math.hypot(ex, ey)
      if (distance >= radius) continue
      const p = (y - y0) * patchWidth + (x - x0)
      // 1 inside, easing to 0 across the feathered edge (smoothstep).
      const t = Math.min(1, (radius - distance) / (radius * FEATHER))
      alpha[p] = t * t * (3 - 2 * t)

      const sx = Math.min(width - 1, Math.max(0, x + dx))
      const sy = Math.min(height - 1, Math.max(0, y + dy))
      const source = (sy * width + sx) * channels
      // Position on the ring for this pixel's direction, between two sampled points.
      const along = ((Math.atan2(ey, ex) / (2 * Math.PI) + 1) % 1) * RING_POINTS
      const k0 = Math.floor(along) % RING_POINTS
      const k1 = (k0 + 1) % RING_POINTS
      const w1 = along - Math.floor(along)
      const toEdge = distance / radius
      for (let c = 0; c < 3; c++) {
        let value = data[source + c]
        if (heal) {
          const edge = ring[k0 * 3 + c] * (1 - w1) + ring[k1 * 3 + c] * w1
          value += mean[c] * (1 - toEdge) + edge * toEdge
        }
        patch[p * 3 + c] = value
      }
    }
  }

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const p = (y - y0) * patchWidth + (x - x0)
      const a = alpha[p]
      if (a === 0) continue
      const i = (y * width + x) * channels
      for (let c = 0; c < 3; c++) data[i + c] = data[i + c] * (1 - a) + patch[p * 3 + c] * a
    }
  }
}

/** Directions and distances (in radii) tried when picking a source automatically. */
const SEARCH_ANGLES = 16
const SEARCH_DISTANCES = [2.5, 4, 6]

/**
 * Picks where to copy a new spot from, like Lightroom does when you click:
 * nearby circles that fit inside the photo are scored, and the best wins.
 * A good source (1) has surroundings with the same texture as the target's,
 * so the copy blends in, and (2) is plain inside, so it doesn't bring a
 * blemish of its own along. Closer sources win ties.
 * Positions are 0–1 photo units, like Spot.
 */
export function findSource(
  image: SourceImage,
  target: { x: number; y: number; radius: number },
): { sourceX: number; sourceY: number } {
  const { data, width, height } = image
  const channels = isFloatImage(image) ? 3 : 4
  const radius = target.radius * Math.max(width, height)
  const cx = target.x * width
  const cy = target.y * height
  const sample = (x: number, y: number, c: number) =>
    sampleAround(data, width, height, channels, x, y, c)

  // Sample positions relative to a circle's center: two rings just outside
  // it (the surroundings) and three inside it (its content).
  const around: [number, number][] = []
  const inside: [number, number][] = [[0, 0]]
  for (let k = 0; k < 24; k++) {
    const angle = (2 * Math.PI * k) / 24
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
    around.push([cos * radius * 1.2, sin * radius * 1.2], [cos * radius * 1.6, sin * radius * 1.6])
    if (k % 3 === 0) inside.push([cos * radius * 0.5, sin * radius * 0.5])
    if (k % 2 === 0) inside.push([cos * radius * 0.85, sin * radius * 0.85])
  }
  const targetAround = around.map(([x, y]) => [0, 1, 2].map((c) => sample(cx + x, cy + y, c)))

  let best: { x: number; y: number; score: number } | null = null
  for (const distance of SEARCH_DISTANCES) {
    for (let a = 0; a < SEARCH_ANGLES; a++) {
      const angle = (2 * Math.PI * a) / SEARCH_ANGLES
      const x = cx + Math.cos(angle) * radius * distance
      const y = cy + Math.sin(angle) * radius * distance
      // The whole circle and its surroundings must be inside the photo.
      const margin = radius * 1.6
      if (x < margin || y < margin || x > width - margin || y > height - margin) continue

      // (1) Texture: surroundings compared after removing the average
      //     difference, since healing matches brightness and color anyway.
      const candidateAround = around.map(([ox, oy]) =>
        [0, 1, 2].map((c) => sample(x + ox, y + oy, c)),
      )
      let score = 0
      for (let c = 0; c < 3; c++) {
        let meanDiff = 0
        for (let i = 0; i < around.length; i++)
          meanDiff += (targetAround[i][c] - candidateAround[i][c]) / around.length
        let aroundMean = 0
        for (let i = 0; i < around.length; i++) {
          const diff = targetAround[i][c] - candidateAround[i][c] - meanDiff
          score += diff * diff
          aroundMean += candidateAround[i][c] / around.length
        }
        // (2) Plain inside: its content close to its own surroundings.
        for (const [ox, oy] of inside) {
          const diff = sample(x + ox, y + oy, c) - aroundMean
          score += diff * diff * (around.length / inside.length)
        }
      }
      score *= 1 + 0.05 * distance
      if (!best || score < best.score) best = { x, y, score }
    }
  }

  // No room for any candidate (a huge spot): fall back to beside it, clamped to the photo.
  const fallback = {
    x: Math.min(width - radius, Math.max(radius, cx + radius * 2.5)),
    y: cy,
  }
  const { x, y } = best ?? fallback
  return { sourceX: x / width, sourceY: y / height }
}
