import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { Button, IconButton } from '../../components/ui'
import type { Edits } from '../../lib/edits'
import { framedSize } from '../../lib/geometry'
import type { SourceImage } from '../../lib/pipeline/types'
import type { Histogram } from '../../lib/pipeline/histogram'
import { PreviewCanvas } from './PreviewCanvas'
import type { ViewCenter, ViewSync, Zoom } from './useViewSync'
import styles from './PreviewViewport.module.scss'

const ZOOM_STEP = 1.25
/**
 * How much one pixel of wheel movement zooms. A mouse wheel notch is ~100 px
 * (one ZOOM_STEP); a trackpad pinch sends many small events, so zooming in
 * proportion to the distance makes both feel natural.
 */
const WHEEL_ZOOM_SPEED = 0.0025
const MIN_ZOOM = 0.1
const MAX_ZOOM = 8
const clampZoom = (zoom: number) => Math.min(Math.max(zoom, MIN_ZOOM), MAX_ZOOM)

/** The point of the photo at the middle of the view, as 0–1 fractions of the scrollable size. */
function readCenter(v: HTMLDivElement | null): ViewCenter | null {
  if (!v) return null
  return {
    x: (v.scrollLeft + v.clientWidth / 2) / v.scrollWidth,
    y: (v.scrollTop + v.clientHeight / 2) / v.scrollHeight,
  }
}

export interface PreviewViewportProps {
  pixels: SourceImage
  edits: Edits
  label: string
  /** Share zoom and pan with other viewports (see useViewSync). Omit for an independent view. */
  sync?: ViewSync
  /** Show the zoom buttons. In a synced group, one set of buttons is enough. */
  showControls?: boolean
  /** Called with the histogram of every render (see PreviewCanvas). */
  onHistogram?: (histogram: Histogram) => void
  /**
   * A tool drawn over the photo (spot circles, mask brush), in a box exactly
   * the photo's size, so it zooms and scrolls with it. With a tool, a plain
   * drag belongs to the tool: pan with Space + drag or the middle button.
   */
  overlay?: ReactNode
}

/**
 * Scrollable area around the preview canvas that adds zoom and pan:
 * - +/− buttons, or Cmd/Ctrl + scroll wheel (trackpad pinch on a Mac) to zoom
 * - Fit / 1:1 buttons, or double-click to toggle between them
 * - drag to pan while zoomed in (scrollbars and trackpad scrolling also work)
 */
export function PreviewViewport({
  pixels,
  edits,
  label,
  sync,
  showControls = true,
  onHistogram,
  overlay,
}: PreviewViewportProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [ownZoom, setOwnZoom] = useState<Zoom>('fit')
  const zoom = sync ? sync.zoom : ownZoom
  const setZoom = sync ? sync.setZoom : setOwnZoom
  // The canvas shows the cropped/rotated image, so size it from that, not from
  // the uncropped preview (that would stretch the photo).
  const { crop, rotation, straighten, cropAspect } = edits
  const size = framedSize(pixels.width, pixels.height, { crop, rotation, straighten, cropAspect })

  // Point of the photo at the center of the view (0–1 of the scrollable size),
  // saved before a zoom and restored after, so zooming doesn't jump to a corner.
  const centerRef = useRef<ViewCenter | null>(null)

  const rememberCenter = () => {
    centerRef.current = readCenter(viewportRef.current)
  }

  // After a zoom (or when a synced viewport scrolled), scroll to the target center.
  const syncedCenter = sync?.center
  useLayoutEffect(() => {
    const v = viewportRef.current
    const center = centerRef.current ?? syncedCenter
    centerRef.current = null
    if (!v || !center) return
    const left = center.x * v.scrollWidth - v.clientWidth / 2
    const top = center.y * v.scrollHeight - v.clientHeight / 2
    // Skip tiny moves, so synced panes don't keep nudging each other.
    if (Math.abs(v.scrollLeft - left) > 1) v.scrollLeft = left
    if (Math.abs(v.scrollTop - top) > 1) v.scrollTop = top
  }, [zoom, syncedCenter])

  const handleScroll = () => {
    const center = readCenter(viewportRef.current)
    if (sync && center) sync.setCenter(center)
  }

  // The viewport's size, kept up to date, so "fit" can be computed: the photo
  // (and a tool's overlay) get an explicit size in every zoom mode.
  const [viewSize, setViewSize] = useState<{ width: number; height: number } | null>(null)
  useLayoutEffect(() => {
    const v = viewportRef.current
    if (!v) return
    const measure = () => setViewSize({ width: v.clientWidth, height: v.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(v)
    return () => observer.disconnect()
  }, [])

  /** The scale "fit" mode shows at: the whole photo in view, never enlarged. */
  const fitScale = useCallback(() => {
    if (!viewSize) return 1
    return Math.min(1, viewSize.width / size.width, viewSize.height / size.height)
  }, [viewSize, size.width, size.height])

  const zoomBy = useCallback(
    (factor: number) => {
      centerRef.current = readCenter(viewportRef.current)
      setZoom((z) => clampZoom((z === 'fit' ? fitScale() : z) * factor))
    },
    [fitScale, setZoom],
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
      const pixelsScrolled = e.deltaMode === WheelEvent.DOM_DELTA_LINE ? e.deltaY * 16 : e.deltaY
      // Capped at one ZOOM_STEP per event, so a fast mouse wheel can't jump too far.
      const factor = Math.exp(-pixelsScrolled * WHEEL_ZOOM_SPEED)
      zoomBy(Math.min(Math.max(factor, 1 / ZOOM_STEP), ZOOM_STEP))
    }
    v.addEventListener('wheel', handleWheel, { passive: false })
    return () => v.removeEventListener('wheel', handleWheel)
  }, [zoomBy])

  // With a tool, holding Space turns the pointer into a hand for panning,
  // like Photoshop and Lightroom. The overlay stops taking clicks meanwhile.
  const [spaceHeld, setSpaceHeld] = useState(false)
  const hasTool = overlay !== undefined
  useEffect(() => {
    if (!hasTool) return
    const isTyping = (target: EventTarget | null) =>
      target instanceof HTMLElement && target.closest('input, textarea, select, [contenteditable]')
    const handleKey = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isTyping(e.target)) return
      e.preventDefault() // no page scroll, and no "click" on a focused button
      setSpaceHeld(e.type === 'keydown')
    }
    const release = () => setSpaceHeld(false)
    window.addEventListener('keydown', handleKey)
    window.addEventListener('keyup', handleKey)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', handleKey)
      window.removeEventListener('keyup', handleKey)
      window.removeEventListener('blur', release)
    }
  }, [hasTool])

  // Drag to pan: remember where the drag started, then scroll by how far the pointer moved.
  const dragStart = useRef<{ x: number; y: number; left: number; top: number } | null>(null)

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (zoom === 'fit') return
    // With a tool, only Space + drag or the middle button pan; a plain drag is the tool's.
    const middleButton = e.button === 1
    if (hasTool && !spaceHeld && !middleButton) return
    if (middleButton) e.preventDefault() // no autoscroll icon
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
  const scale = isFit ? fitScale() : zoom
  const panning = hasTool && spaceHeld

  return (
    <div className={styles.root}>
      <div
        ref={viewportRef}
        className={[
          styles.viewport,
          !isFit && (!hasTool || panning) && styles.zoomed,
          panning && styles.panning,
        ]
          .filter(Boolean)
          .join(' ')}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        // In a tool, double-clicks belong to the tool (e.g. two quick spots).
        onDoubleClick={hasTool ? undefined : () => setZoomKeepingCenter(isFit ? 1 : 'fit')}
        onScroll={handleScroll}
      >
        <div
          className={styles.stage}
          style={{ width: size.width * scale, height: size.height * scale }}
        >
          <PreviewCanvas
            pixels={pixels}
            edits={edits}
            label={label}
            onHistogram={onHistogram}
            className={styles.canvas}
          />
          {overlay}
        </div>
      </div>

      {showControls && (
        <div className={styles.controls} role="group" aria-label="Zoom">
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
      )}
    </div>
  )
}
