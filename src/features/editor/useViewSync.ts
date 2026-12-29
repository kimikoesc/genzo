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

export function useViewSync(): ViewSync {
  const [zoom, setZoom] = useState<Zoom>('fit')
  const [center, setCenterState] = useState<ViewCenter>({ x: 0.5, y: 0.5 })
  // Ignore sub-pixel differences: the panes echo each other's scroll events,
  // and this stops that echo from re-rendering forever.
  const setCenter = useCallback((next: ViewCenter) => {
    setCenterState((previous) =>
      Math.abs(previous.x - next.x) < 1e-4 && Math.abs(previous.y - next.y) < 1e-4
        ? previous
        : next,
    )
  }, [])
  return { zoom, setZoom, center, setCenter }
}
