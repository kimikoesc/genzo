import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { Button, IconButton } from '../../components/ui'
import type { Edits } from '../../lib/edits'
import type { PixelData } from '../../lib/pipeline/types'
import { PreviewCanvas } from './PreviewCanvas'
import styles from './PreviewViewport.module.scss'

/**
 * 'fit' shows the whole photo. A number is the zoom factor in screen pixels per
 * preview pixel, so 1 = "100%" (1:1).
 */
type Zoom = 'fit' | number

const ZOOM_STEP = 1.25
const MIN_ZOOM = 0.1
const MAX_ZOOM = 8
const clampZoom = (zoom: number) => Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM)

export interface PreviewViewportProps {
  pixels: PixelData
  edits: Edits
  label: string
}

/**
 * Scrollable area around the preview canvas that adds zoom and pan:
 * - +/− buttons, or Cmd/Ctrl + scroll wheel (trackpad pinch on a Mac) to zoom
 * - Fit / 1:1 buttons, or double-click to toggle between them
 * - drag to pan while zoomed in (scrollbars and trackpad scrolling also work)
 */
export function PreviewViewport({ pixels, edits, label }: PreviewViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [zoom, setZoom] = useState<Zoom>('fit')

  // Point of the photo at the center of the view (0–1 of the scrollable size),
  // saved before a zoom and restored after, so zooming doesn't jump to a corner.
  const centerRef = useRef<{ x: number; y: number } | null>(null)

  const rememberCenter = () => {
    const v = viewportRef.current
    if (!v) return
    centerRef.current = {
      x: (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth,
      y: (v.scrollTop + v.clientHeight / 2) / v.scrollHeight,
    }
  }

  useLayoutEffect(() => {
    const v = viewportRef.current
    const center = centerRef.current
    if (!v || !center) return
    v.scrollLeft = center.x * v.scrollWidth - v.clientWidth / 2
    v.scrollTop = center.y * v.scrollHeight - v.clientHeight / 2
    centerRef.current = null
  }, [zoom])

  /** The scale "fit" mode currently shows at; needed to zoom in/out starting from fit. */
  const fitScale = useCallback(() => {
    const v = viewportRef.current
    if (!v) return 1
    return Math.min(1, v.clientWidth / pixels.width, v.clientHeight / pixels.height)
  }, [pixels])

  const zoomBy = useCallback(
    (factor: number) => {
      rememberCenter()
      setZoom((z) => clampZoom((z === 'fit' ? fitScale() : z) * factor))
    },
    [fitScale],
  )

  const setZoomKeepingCenter = (next: Zoom) => {
    rememberCenter()
    setZoom(next)
  }

  // Cmd/Ctrl + wheel zooms. Added by hand because React's onWheel is "passive",
  // and a passive listener can't preventDefault() the browser's own page zoom.
  useEffect(() => {
    const v = viewportRef.current
    if (!v) return
    const handleWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zoomBy(e.deltaY < 0 ? ZOOM_STEP : 1 / ZOOM_STEP)
    }
    v.addEventListener('wheel', handleWheel, { passive: false })
    return () => v.removeEventListener('wheel', handleWheel)
  }, [zoomBy])

  // Drag to pan: remember where the drag started, then scroll by how far the pointer moved.
  const dragStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null)

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (zoom === 'fit') return
    const v = e.currentTarget
    dragStart.current = { x: e.clientX, y: e.clientY, left: v.scrollLeft, top: v.scrollTop }
    v.setPointerCapture(e.pointerId) // keep receiving moves even outside the viewport
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const start = dragStart.current
    if (!start) return
    e.currentTarget.scrollLeft = start.left - (e.clientX - start.x)
    e.currentTarget.scrollTop = start.top - (e.clientY - start.y)
  }

  const endDrag = () => {
    dragStart.current = null
  }

  const isFit = zoom === 'fit'

  return (
    <div className={styles.root}>
      <div
        ref={viewportRef}
        className={[styles.viewport, !isFit && styles.zoomed].filter(Boolean).join(' ')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={() => setZoomKeepingCenter(isFit ? 1 : 'fit')}
      >
        <PreviewCanvas
          pixels={pixels}
          edits={edits}
          label={label}
          className={isFit ? styles.fit : styles.canvas}
          style={isFit ? undefined : { width: pixels.width * zoom, height: pixels.height * zoom }}
        />
      </div>

      <div className={styles.controls}>
        <IconButton label="Zoom out" onClick={() => zoomBy(1 / ZOOM_STEP)}>
          −
        </IconButton>
        <span className={styles.zoomLevel}>{isFit ? 'Fit' : `${Math.round(zoom * 100)}%`}</span>
        <IconButton label="Zoom in" onClick={() => zoomBy(ZOOM_STEP)}>
          +
        </IconButton>
        <Button variant="ghost" onClick={() => setZoomKeepingCenter('fit')} disabled={isFit}>
          Fit
        </Button>
        <Button variant="ghost" onClick={() => setZoomKeepingCenter(1)} disabled={zoom === 1}>
          1:1
        </Button>
      </div>
    </div>
  )
}
