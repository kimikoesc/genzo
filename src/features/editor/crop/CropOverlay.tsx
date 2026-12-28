import { useRef, type PointerEvent } from 'react'
import { moveCrop, resizeCrop, type CropHandle } from '../../../lib/crop'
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

/**
 * Crop box drawn over the photo: drag inside to move it, drag a corner to resize.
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
