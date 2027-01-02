import { useEffect, useMemo, useRef, type CSSProperties } from 'react'
import type { Edits } from '../../lib/edits'
import { applyGeometry } from '../../lib/geometry'
import type { Histogram } from '../../lib/pipeline/histogram'
import type { PixelData, SourceImage } from '../../lib/pipeline/types'
import { PreviewRenderer } from '../../lib/previewClient'
import { applySpots } from '../../lib/spots'

/** Longest side of the quick draft drawn while a slider is moving (~1/4 of the pixels). */
const DRAFT_SIZE = 800
/** How long edits must stay still before the full-quality render runs. */
const SETTLE_MS = 150

export interface PreviewCanvasProps {
  /** Original preview pixels; never modified. */
  pixels: SourceImage
  edits: Edits
  /** Accessible description of what the canvas shows. */
  label: string
  /** Sizing comes from the parent (PreviewViewport handles fit and zoom). */
  className?: string
  style?: CSSProperties
  /** Called with the histogram of every render. */
  onHistogram?: (histogram: Histogram) => void
}

/**
 * Renders the photo with its edits applied. Re-renders whenever the edits change.
 *
 * The color pipeline runs in a Web Worker (see lib/previewClient.ts), so the
 * page stays responsive while it works. Two-step rendering keeps sliders
 * smooth: every change first asks for a small draft (fast, slightly soft),
 * and once the edits stop changing for SETTLE_MS the full-size render
 * replaces it. Lightroom does the same while dragging.
 */
export function PreviewCanvas({
  pixels,
  edits,
  label,
  className,
  style,
  onHistogram,
}: PreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<PreviewRenderer | null>(null)

  // Spots, crop and rotation only change when their own controls move, so
  // cache the result instead of redoing them on every color slider tick.
  const { spots, crop, rotation, straighten, cropAspect } = edits
  const framed = useMemo(
    () => applyGeometry(applySpots(pixels, spots), { crop, rotation, straighten, cropAspect }),
    [pixels, spots, crop, rotation, straighten, cropAspect],
  )
  const framedRef = useRef(framed)
  // The worker is created once, so it reads the latest callback through a ref.
  const onHistogramRef = useRef(onHistogram)
  useEffect(() => {
    onHistogramRef.current = onHistogram
  })

  // 1. One worker per canvas, for as long as the canvas is shown.
  useEffect(() => {
    const renderer = new PreviewRenderer((result, histogram) => {
      if (canvasRef.current) draw(canvasRef.current, result, framedRef.current)
      onHistogramRef.current?.(histogram)
    })
    rendererRef.current = renderer
    return () => {
      renderer.dispose()
      rendererRef.current = null
    }
  }, [])

  // 2. Send the worker new pixels when the photo, spots, crop or rotation change.
  useEffect(() => {
    framedRef.current = framed
    rendererRef.current?.setSource(framed, DRAFT_SIZE)
  }, [framed])

  // 3. Render: a draft right away, full quality once the edits stop changing.
  useEffect(() => {
    const renderer = rendererRef.current
    if (!renderer) return
    renderer.render(edits, true)
    // Skipped when the photo is already small enough that the draft *is* full quality.
    if (Math.max(framed.width, framed.height) <= DRAFT_SIZE) return
    const timer = setTimeout(() => renderer.render(edits, false), SETTLE_MS)
    return () => clearTimeout(timer)
  }, [framed, edits])

  return (
    <canvas ref={canvasRef} className={className} style={style} role="img" aria-label={label} />
  )
}

/**
 * Draws a render onto the canvas. The canvas always keeps the full size, so
 * the layout never jumps; a smaller draft is stretched to fill it.
 */
function draw(
  canvas: HTMLCanvasElement,
  result: PixelData,
  fullSize: { width: number; height: number },
) {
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
