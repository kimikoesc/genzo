import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { moveCrop, resizeCrop, resizeCropBy, type CropHandle } from '../../../lib/crop'
import type { CropRect } from '../../../lib/edits'
import styles from './CropOverlay.module.scss'

export interface CropOverlayProps {
  crop: CropRect
  onChange: (crop: CropRect) => void
  /** Locked width / height in 0–1 frame units, or null for free-form. */
  ratio: number | null
}

type DragState = {
  handle: CropHandle | 'move'
  start: { x: number; y: number }
  startCrop: CropRect
}

const CORNERS: CropHandle[] = ['nw', 'ne', 'sw', 'se']

/** Keyboard step in 0–1 photo units: 1% of the photo, or 10% with Shift. */
const KEY_STEP = 0.01
const LARGE_KEY_STEP = 0.1
const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/**
 * Crop box drawn over the photo: drag inside to move it, drag a corner to resize.
 * Keyboard: focus the box (Tab), arrows move it, Alt/Option + arrows resize it,
 * Shift for bigger steps.
 * Positions are percentages of the photo, so it works at any display size.
 */
export function CropOverlay({ crop, onChange, ratio }: CropOverlayProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const drag = useRef<DragState | null>(null)

  /** Pointer position in 0–1 units of the photo. */
  const toUnits = (e: PointerEvent) => {
    const rect = rootRef.current!.getBoundingClientRect()
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height }
  }

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // Each draggable element carries its role in a data-handle attribute.
    const handle = (e.target as HTMLElement).dataset.handle as DragState['handle'] | undefined
    if (!handle) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { handle, start: toUnits(e), startCrop: crop }
  }

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const state = drag.current
    if (!state) return
    const pointer = toUnits(e)
    onChange(
      state.handle === 'move'
        ? moveCrop(state.startCrop, pointer.x - state.start.x, pointer.y - state.start.y)
        : resizeCrop(state.startCrop, state.handle, pointer, ratio),
    )
  }

  const endDrag = () => {
    drag.current = null
  }

  const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const arrow = ARROWS[e.key]
    if (!arrow) return
    // Handled here: keep the page-wide arrow shortcuts (next/previous photo) out of it.
    e.preventDefault()
    e.stopPropagation()
    const step = e.shiftKey ? LARGE_KEY_STEP : KEY_STEP
    const [dx, dy] = [arrow[0] * step, arrow[1] * step]
    onChange(e.altKey ? resizeCropBy(crop, dx, dy, ratio) : moveCrop(crop, dx, dy))
  }

  const percent = (v: number) => `${v * 100}%`

  return (
    <div
      ref={rootRef}
      className={styles.overlay}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <div
        className={styles.box}
        data-handle="move"
        tabIndex={0}
        role="group"
        aria-label="Crop area. Arrow keys move it, Alt or Option plus arrow keys resize it, Shift for larger steps."
        onKeyDown={handleKeyDown}
        style={{
          left: percent(crop.x),
          top: percent(crop.y),
          width: percent(crop.width),
          height: percent(crop.height),
        }}
      >
        {CORNERS.map((corner) => (
          <div key={corner} className={`${styles.handle} ${styles[corner]}`} data-handle={corner} />
        ))}
      </div>
    </div>
  )
}
