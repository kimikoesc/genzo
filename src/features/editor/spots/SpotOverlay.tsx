import { useRef, type KeyboardEvent, type PointerEvent, type SVGProps } from 'react'
import type { Spot } from '../../../lib/edits'
import {
  frameToSource,
  rotatedSize,
  sourceToFrame,
  straightenScale,
  type GeometryEdits,
} from '../../../lib/geometry'
import type { SpotsChangeHandler } from './spotBrush'
import styles from './SpotOverlay.module.scss'

type Point = { x: number; y: number }

export interface SpotOverlayProps {
  spots: Spot[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onSpotsChange: SpotsChangeHandler
  /** A click on the photo outside any spot, in 0–1 units of the original photo. */
  onAdd: (point: Point) => void
  /** Size of the original photo, and how it is framed on screen. */
  source: { width: number; height: number }
  geometry: GeometryEdits
}

type Part = 'target' | 'source'
type DragState = { id: string; part: Part; start: Point; startSpot: Spot }

/** Keyboard step, in 0–1 units of the framed photo: 1%, or 5% with Shift. */
const KEY_STEP = 0.01
const LARGE_KEY_STEP = 0.05
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/**
 * Spot circles drawn over the framed photo. Click the photo to add a spot;
 * drag a spot's solid circle to move it, or its dashed circle to change where
 * it copies from. The selected spot shows its source and a line to it.
 * Keyboard: Tab to a spot, arrows move its source (Shift: bigger steps),
 * Delete or Backspace removes it.
 *
 * Spots are stored on the original photo, so positions are converted with
 * sourceToFrame / frameToSource. The SVG uses the framed photo's size (in
 * original pixels) as its coordinate system, so circles stay round.
 */
export function SpotOverlay({
  spots,
  selectedId,
  onSelect,
  onSpotsChange,
  onAdd,
  source,
  geometry,
}: SpotOverlayProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<DragState | null>(null)

  const frame = rotatedSize(source.width, source.height, geometry.rotation)
  const viewWidth = geometry.crop.width * frame.width
  const viewHeight = geometry.crop.height * frame.height
  /** Original pixels → on-screen units, for radii. */
  const radiusScale =
    Math.max(source.width, source.height) *
    straightenScale(frame.width, frame.height, geometry.straighten)

  const toView = (x: number, y: number) => {
    const p = sourceToFrame({ x, y }, source, geometry)
    return { x: p.x * viewWidth, y: p.y * viewHeight }
  }
  /** Pointer position in 0–1 units of the original photo. */
  const pointerToSource = (e: PointerEvent) => {
    const rect = svgRef.current!.getBoundingClientRect()
    const framed = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
    }
    return frameToSource(framed, source, geometry)
  }

  const update = (id: string, changes: Partial<Spot>) =>
    onSpotsChange(spots.map((s) => (s.id === id ? { ...s, ...changes } : s)))

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    const { spotId, part } = (e.target as SVGElement).dataset
    const point = pointerToSource(e)
    if (!spotId || !part) {
      onAdd(point)
      return
    }
    const spot = spots.find((s) => s.id === spotId)
    if (!spot) return
    onSelect(spotId)
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: spotId, part: part as Part, start: point, startSpot: spot }
  }

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const state = drag.current
    if (!state) return
    const point = pointerToSource(e)
    const dx = point.x - state.start.x
    const dy = point.y - state.start.y
    const { startSpot } = state
    update(
      state.id,
      state.part === 'target'
        ? { x: clamp01(startSpot.x + dx), y: clamp01(startSpot.y + dy) }
        : { sourceX: clamp01(startSpot.sourceX + dx), sourceY: clamp01(startSpot.sourceY + dy) },
    )
  }

  const endDrag = () => {
    drag.current = null
  }

  const handleKeyDown = (e: KeyboardEvent, spot: Spot) => {
    const arrow = ARROWS[e.key]
    if (e.key === 'Delete' || e.key === 'Backspace') {
      onSpotsChange(
        spots.filter((s) => s.id !== spot.id),
        true,
      )
      onSelect(null)
    } else if (arrow) {
      // Step on screen, so arrows follow what is seen even on a rotated photo.
      const step = e.shiftKey ? LARGE_KEY_STEP : KEY_STEP
      const from = sourceToFrame({ x: spot.sourceX, y: spot.sourceY }, source, geometry)
      const to = frameToSource(
        { x: from.x + arrow[0] * step, y: from.y + arrow[1] * step },
        source,
        geometry,
      )
      update(spot.id, { sourceX: clamp01(to.x), sourceY: clamp01(to.y) })
    } else {
      return
    }
    // Handled here: keep the page-wide shortcuts (delete photo, next photo) out of it.
    e.preventDefault()
    e.stopPropagation()
  }

  return (
    <svg
      ref={svgRef}
      className={styles.overlay}
      viewBox={`0 0 ${viewWidth} ${viewHeight}`}
      role="group"
      aria-label="Spots. Click the photo to remove a spot there."
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {spots.map((spot, index) => {
        const target = toView(spot.x, spot.y)
        const from = toView(spot.sourceX, spot.sourceY)
        const r = spot.radius * radiusScale
        const selected = spot.id === selectedId
        return (
          <g key={spot.id} className={selected ? styles.selected : undefined}>
            {selected && (
              <>
                <line className={styles.link} x1={from.x} y1={from.y} x2={target.x} y2={target.y} />
                <SpotCircle
                  className={styles.source}
                  cx={from.x}
                  cy={from.y}
                  r={r}
                  spotId={spot.id}
                  part="source"
                />
              </>
            )}
            <SpotCircle
              className={styles.target}
              cx={target.x}
              cy={target.y}
              r={r}
              spotId={spot.id}
              part="target"
              tabIndex={0}
              role="button"
              aria-label={`Spot ${index + 1}. Arrow keys move where it copies from; Delete removes it.`}
              aria-pressed={selected}
              onFocus={() => onSelect(spot.id)}
              onKeyDown={(e) => handleKeyDown(e, spot)}
            />
          </g>
        )
      })}
    </svg>
  )
}

type SpotCircleProps = SVGProps<SVGCircleElement> & { spotId: string; part: Part }

/** A circle with a dark halo under its white line, so it shows on light and dark photos alike. */
function SpotCircle({ spotId, part, className, cx, cy, r, ...rest }: SpotCircleProps) {
  return (
    <>
      <circle className={styles.halo} cx={cx} cy={cy} r={r} />
      <circle
        className={className}
        cx={cx}
        cy={cy}
        r={r}
        data-spot-id={spotId}
        data-part={part}
        {...rest}
      />
    </>
  )
}
