import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import type { Edits } from '../../lib/edits'
import { applyGeometry } from '../../lib/geometry'
import { scalePixels } from '../../lib/loadImage'
import { applyEdits } from '../../lib/pipeline/applyEdits'
import type { PixelData } from '../../lib/pipeline/types'

/** Longest side of the quick draft drawn while a slider is moving (~1/4 of the pixels). */
const DRAFT_SIZE = 800
/** How long edits must stay still before the full-quality render runs. */
const SETTLE_MS = 150

export interface PreviewCanvasProps {
  /** Original preview pixels; never modified. */
  pixels: PixelData
  edits: Edits
  /** Accessible description of what the canvas shows. */
  label: string
  /** Sizing comes from the parent (PreviewViewport handles fit and zoom). */
  className?: string
  style?: CSSProperties
}

/**
 * Renders the photo with its edits applied. Re-renders whenever the edits change.
 *
 * Two-step rendering keeps sliders smooth: every change first draws a small
 * draft (fast, slightly soft), and once the edits stop changing for SETTLE_MS
 * the full-size render replaces it. Lightroom does the same while dragging.
 */
export function PreviewCanvas({ pixels, edits, label, className, style }: PreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  // Crop and rotation only change when their own controls move, so cache the
  // result instead of redrawing the geometry on every color slider tick.
  const { crop, rotation, straighten } = edits
  const framed = useMemo(
    () => applyGeometry(pixels, { crop, rotation, straighten }),
    [pixels, crop, rotation, straighten],
  )
  const draft = useMemo(() => scalePixels(framed, DRAFT_SIZE), [framed])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    // Draft on the next animation frame; a newer change cancels it (see cleanup).
    const frame = requestAnimationFrame(() => draw(canvas, applyEdits(draft, edits), framed))
    // Full quality once nothing has changed for a moment. Skipped when the
    // photo is already small enough that the draft *is* full quality.
    const timer =
      draft === framed
        ? undefined
        : setTimeout(() => draw(canvas, applyEdits(framed, edits), framed), SETTLE_MS)

    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [framed, draft, edits])

  return (
    <canvas ref={canvasRef} className={className} style={style} role="img" aria-label={label} />
  )
}

/**
 * Draws a render onto the canvas. The canvas always keeps the full size, so
 * the layout never jumps; a smaller draft is stretched to fill it.
 */
function draw(canvas: HTMLCanvasElement, result: PixelData, fullSize: PixelData) {
  if (canvas.width !== fullSize.width) canvas.width = fullSize.width
  if (canvas.height !== fullSize.height) canvas.height = fullSize.height
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  const image = new ImageData(result.data, result.width, result.height)
  if (result.width === fullSize.width && result.height === fullSize.height) {
    ctx.putImageData(image, 0, 0)
    return
  }
  // putImageData can't scale, so stage the draft on an offscreen canvas and drawImage it.
  const staging = new OffscreenCanvas(result.width, result.height)
  staging.getContext('2d')!.putImageData(image, 0, 0)
  ctx.drawImage(staging, 0, 0, fullSize.width, fullSize.height)
}
