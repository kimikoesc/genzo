import { useEffect, useRef, type CSSProperties } from 'react'
import type { Edits } from '../../lib/edits'
import { applyEdits } from '../../lib/pipeline/applyEdits'
import type { PixelData } from '../../lib/pipeline/types'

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

/** Renders the photo with its edits applied. Re-renders whenever the edits change. */
export function PreviewCanvas({ pixels, edits, label, className, style }: PreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    // Render on the next animation frame. If the edits change again before then
    // (fast slider drag), the cleanup cancels this frame, so we only ever render
    // the latest values, at most once per screen refresh.
    const frame = requestAnimationFrame(() => {
      const canvas = canvasRef.current
      if (!canvas) return
      const result = applyEdits(pixels, edits)
      canvas.width = result.width
      canvas.height = result.height
      canvas
        .getContext('2d')
        ?.putImageData(new ImageData(result.data, result.width, result.height), 0, 0)
    })
    return () => cancelAnimationFrame(frame)
  }, [pixels, edits])

  return (
    <canvas ref={canvasRef} className={className} style={style} role="img" aria-label={label} />
  )
}
