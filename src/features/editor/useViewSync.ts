import { useCallback, useState, type Dispatch, type SetStateAction } from 'react'

/** 'fit' shows the whole photo; a number is screen pixels per preview pixel (1 = 100%). */
export type Zoom = 'fit' | number

/** A point in the photo, as 0–1 fractions of its width and height. */
export interface ViewCenter {
  x: number
  y: number
}

/**
 * Zoom and pan shared by several PreviewViewports, so the compare view's two
 * panes zoom and scroll together. The pan is stored as fractions, so it also
 * lines up photos of different sizes (e.g. an inspiration photo).
 */
export interface ViewSync {
  zoom: Zoom
  setZoom: Dispatch<SetStateAction<Zoom>>
  center: ViewCenter
  setCenter: (center: ViewCenter) => void
}

/**
 * @param resetKey when it changes (e.g. another photo is opened), zoom and pan
 *   start over at Fit, without an effect: the state remembers which key it belongs to.
 */
export function useViewSync(resetKey?: string): ViewSync {
  const [state, setState] = useState<{ key?: string; zoom: Zoom; center: ViewCenter }>({
    key: resetKey,
    zoom: 'fit',
    center: { x: 0.5, y: 0.5 },
  })
  const current = state.key === resetKey ? state : { key: resetKey, ...DEFAULT_VIEW }

  const setZoom: Dispatch<SetStateAction<Zoom>> = useCallback(
    (next) =>
      setState((previous) => {
        const base = previous.key === resetKey ? previous : { key: resetKey, ...DEFAULT_VIEW }
        return { ...base, zoom: typeof next === 'function' ? next(base.zoom) : next }
      }),
    [resetKey],
  )
  // Ignore sub-pixel differences: the panes echo each other's scroll events,
  // and this stops that echo from re-rendering forever.
  const setCenter = useCallback(
    (next: ViewCenter) =>
      setState((previous) => {
        const base = previous.key === resetKey ? previous : { key: resetKey, ...DEFAULT_VIEW }
        const same =
          Math.abs(base.center.x - next.x) < 1e-4 && Math.abs(base.center.y - next.y) < 1e-4
        return same && base === previous ? previous : { ...base, center: same ? base.center : next }
      }),
    [resetKey],
  )
  return { zoom: current.zoom, setZoom, center: current.center, setCenter }
}

const DEFAULT_VIEW: { zoom: Zoom; center: ViewCenter } = { zoom: 'fit', center: { x: 0.5, y: 0.5 } }
