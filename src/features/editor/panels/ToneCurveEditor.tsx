import { useRef, useState, type PointerEvent } from 'react'
import type { CurvePoint } from '../../../lib/edits'
import { createCurve } from '../../../lib/pipeline/curve'
import styles from './ToneCurveEditor.module.scss'

/** The SVG uses the same 0–255 units as the points, so no conversion is needed when drawing. */
const MAX = 255
/** Minimum horizontal gap between points, so they can't stack on top of each other. */
const MIN_GAP = 4

export interface ToneCurveEditorProps {
  points: CurvePoint[]
  onChange: (points: CurvePoint[]) => void
  /** CSS color of the curve line. */
  color: string
  label: string
}

/**
 * Interactive curve graph:
 * - drag a point to move it (end points move only up and down)
 * - press on an empty spot to add a point there and keep dragging it
 * - double-click a middle point to remove it
 */
export function ToneCurveEditor({ points, onChange, color, label }: ToneCurveEditorProps) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [dragIndex, setDragIndex] = useState<number | null>(null)

  /** Converts a pointer position into curve units (0–255, y pointing up). */
  const toCurveUnits = (e: PointerEvent): CurvePoint => {
    const rect = svgRef.current!.getBoundingClientRect()
    const clamp = (v: number) => Math.round(Math.min(Math.max(v, 0), MAX))
    return {
      x: clamp(((e.clientX - rect.left) / rect.width) * MAX),
      y: clamp(MAX - ((e.clientY - rect.top) / rect.height) * MAX),
    }
  }

  /** Moves point `index` to `target`, keeping it between its neighbors so points stay sorted. */
  const movePoint = (index: number, target: CurvePoint) => {
    const isEnd = index === 0 || index === points.length - 1
    const minX = isEnd ? points[index].x : points[index - 1].x + MIN_GAP
    const maxX = isEnd ? points[index].x : points[index + 1].x - MIN_GAP
    const next = [...points]
    next[index] = { x: Math.min(Math.max(target.x, minX), maxX), y: target.y }
    onChange(next)
  }

  const handlePointerDown = (e: PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId) // keep dragging even outside the graph
    const target = toCurveUnits(e)
    const hitIndex = (e.target as Element).getAttribute('data-index')

    if (hitIndex !== null) {
      setDragIndex(Number(hitIndex))
      return
    }

    // Pressed on empty space: insert a new point in x order, unless too close to another.
    const insertAt = points.findIndex((p) => p.x > target.x)
    if (insertAt <= 0) return // left of the first point or right of the last one
    const tooClose = points.some((p) => Math.abs(p.x - target.x) < MIN_GAP)
    if (tooClose) return
    onChange([...points.slice(0, insertAt), target, ...points.slice(insertAt)])
    setDragIndex(insertAt)
  }

  const handlePointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (dragIndex !== null) movePoint(dragIndex, toCurveUnits(e))
  }

  const removePoint = (index: number) => {
    if (index === 0 || index === points.length - 1) return // the end points always stay
    onChange(points.filter((_, i) => i !== index))
  }

  // Sample the curve to draw it as a polyline (SVG y points down, so flip it).
  const curve = createCurve(points)
  const path = Array.from({ length: 65 }, (_, i) => {
    const x = (i / 64) * MAX
    return `${x},${MAX - curve(x / MAX) * MAX}`
  }).join(' ')

  return (
    <svg
      ref={svgRef}
      className={styles.graph}
      viewBox={`0 0 ${MAX} ${MAX}`}
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={() => setDragIndex(null)}
      onPointerCancel={() => setDragIndex(null)}
    >
      {/* Quarter grid and the neutral diagonal, for reference. */}
      {[64, 128, 191].map((v) => (
        <g key={v} className={styles.grid}>
          <line x1={v} y1={0} x2={v} y2={MAX} />
          <line x1={0} y1={v} x2={MAX} y2={v} />
        </g>
      ))}
      <line className={styles.grid} x1={0} y1={MAX} x2={MAX} y2={0} />

      <polyline className={styles.curve} points={path} style={{ stroke: color }} />

      {points.map((p, i) => (
        <circle
          key={i}
          data-index={i}
          className={styles.point}
          cx={p.x}
          cy={MAX - p.y}
          r={5}
          onDoubleClick={() => removePoint(i)}
        />
      ))}
    </svg>
  )
}
