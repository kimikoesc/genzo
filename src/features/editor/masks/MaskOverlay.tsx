import { useEffect, useRef, useState, type PointerEvent } from 'react'
import type { BrushStroke, Mask } from '../../../lib/edits'
import {
  frameToSource,
  rotatedSize,
  sourceToFrame,
  straightenScale,
  type GeometryEdits,
} from '../../../lib/geometry'
import { rasterizeMask } from '../../../lib/masks'
import type { MaskBrush } from './maskBrush'
import styles from './MaskOverlay.module.scss'

type Point = { x: number; y: number }

export interface MaskOverlayProps {
  /** The mask being painted. */
  mask: Mask
  brush: MaskBrush
  /** Tint the painted area so it can be seen. */
  showMask: boolean
  /** Match lighting: the next click picks the reference instead of painting. */
  picking: boolean
  onStrokesChange: (strokes: BrushStroke[], separateStep: boolean) => void
  /** A click while picking, in 0–1 units of the framed photo. */
  onPick: (point: Point) => void
  /** Size of the original photo, and how it is framed on screen. */
  source: { width: number; height: number }
  geometry: GeometryEdits
}

/** Longest side of the tint image. Shown stretched: the mask is soft, so this is plenty. */
const TINT_SIZE = 512

/**
 * Brush painting over the framed photo. Drag to paint (or erase) the mask;
 * a circle follows the pointer to show the brush size. Points are stored on
 * the original photo (frameToSource), so strokes survive crop and rotation.
 */
export function MaskOverlay({
  mask,
  brush,
  showMask,
  picking,
  onStrokesChange,
  onPick,
  source,
  geometry,
}: MaskOverlayProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const tintRef = useRef<HTMLCanvasElement>(null)
  /** While a stroke is being drawn: the mask's strokes including it (the last one). */
  const drawing = useRef<{ strokes: BrushStroke[] } | null>(null)
  const [pointer, setPointer] = useState<Point | null>(null)

  const frame = rotatedSize(source.width, source.height, geometry.rotation)
  const viewWidth = geometry.crop.width * frame.width
  const viewHeight = geometry.crop.height * frame.height
  const brushRadius =
    brush.radius *
    Math.max(source.width, source.height) *
    straightenScale(frame.width, frame.height, geometry.straighten)

  // Redraw the tint whenever the strokes change: the mask in the overlay
  // color, drawn at low resolution and stretched over the photo.
  useEffect(() => {
    const canvas = tintRef.current
    if (!canvas) return
    const scale = TINT_SIZE / Math.max(viewWidth, viewHeight)
    const width = Math.max(1, Math.round(viewWidth * scale))
    const height = Math.max(1, Math.round(viewHeight * scale))
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')!
    const { alpha } = rasterizeMask(mask.strokes, width, height, geometry)
    const shape = new ImageData(width, height)
    for (let i = 0; i < alpha.length; i++) shape.data[i * 4 + 3] = Math.round(alpha[i] * 255)
    const stencil = new OffscreenCanvas(width, height)
    stencil.getContext('2d')!.putImageData(shape, 0, 0)
    // Fill with the theme's overlay color, then keep it only where the mask is.
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--color-mask-overlay')
    ctx.fillRect(0, 0, width, height)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(stencil, 0, 0)
  }, [mask.strokes, geometry, viewWidth, viewHeight])

  /** Pointer position in 0–1 units of the framed photo. */
  const toFrame = (e: PointerEvent): Point => {
    const rect = rootRef.current!.getBoundingClientRect()
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height }
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    if (picking) {
      onPick(toFrame(e))
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    const stroke: BrushStroke = {
      points: [frameToSource(toFrame(e), source, geometry)],
      radius: brush.radius,
      feather: brush.feather,
      erase: brush.erase,
    }
    const strokes = [...mask.strokes, stroke]
    drawing.current = { strokes }
    onStrokesChange(strokes, true) // a new stroke is its own undo step
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const framed = toFrame(e)
    setPointer(framed)
    const state = drawing.current
    if (!state) return
    const strokes = state.strokes
    const stroke = strokes[strokes.length - 1]
    const point = frameToSource(framed, source, geometry)
    const last = stroke.points[stroke.points.length - 1]
    // Add points a quarter brush apart: smooth lines without thousands of points.
    const spacing =
      Math.hypot((point.x - last.x) * source.width, (point.y - last.y) * source.height) /
      Math.max(source.width, source.height)
    if (spacing < stroke.radius / 4) return
    const next = [...strokes.slice(0, -1), { ...stroke, points: [...stroke.points, point] }]
    drawing.current = { strokes: next }
    onStrokesChange(next, false)
  }

  const endStroke = () => {
    drawing.current = null
  }

  return (
    <div
      ref={rootRef}
      className={`${styles.overlay} ${picking ? styles.picking : ''}`}
      role="application"
      aria-label={
        picking
          ? 'Click a well-lit area to match the mask to it.'
          : `Mask painting. Drag to ${brush.erase ? 'erase' : 'paint'}.`
      }
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endStroke}
      onPointerCancel={endStroke}
      onPointerLeave={() => setPointer(null)}
    >
      <canvas ref={tintRef} className={styles.tint} hidden={!showMask} />
      {mask.reference && <ReferenceMarker reference={mask.reference} {...{ source, geometry }} />}
      {pointer && (
        <svg
          className={styles.cursor}
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          aria-hidden="true"
        >
          <circle
            className={styles.cursorHalo}
            cx={pointer.x * viewWidth}
            cy={pointer.y * viewHeight}
            r={brushRadius}
          />
          <circle
            className={styles.cursorLine}
            cx={pointer.x * viewWidth}
            cy={pointer.y * viewHeight}
            r={brushRadius}
          />
        </svg>
      )}
    </div>
  )
}

/** The lit reference circle chosen with Match lighting, drawn dashed. */
function ReferenceMarker({
  reference,
  source,
  geometry,
}: {
  reference: NonNullable<Mask['reference']>
  source: { width: number; height: number }
  geometry: GeometryEdits
}) {
  const frame = rotatedSize(source.width, source.height, geometry.rotation)
  const viewWidth = geometry.crop.width * frame.width
  const viewHeight = geometry.crop.height * frame.height
  const center = sourceToFrame(reference, source, geometry)
  const r =
    reference.radius *
    Math.max(source.width, source.height) *
    straightenScale(frame.width, frame.height, geometry.straighten)
  return (
    <svg className={styles.cursor} viewBox={`0 0 ${viewWidth} ${viewHeight}`} aria-hidden="true">
      <circle
        className={styles.cursorHalo}
        cx={center.x * viewWidth}
        cy={center.y * viewHeight}
        r={r}
      />
      <circle
        className={`${styles.cursorLine} ${styles.reference}`}
        cx={center.x * viewWidth}
        cy={center.y * viewHeight}
        r={r}
      />
    </svg>
  )
}
