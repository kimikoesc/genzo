import type { Edits } from './edits'
import type { Histogram } from './pipeline/histogram'
import type { PixelData, SourceImage } from './pipeline/types'

export type PreviewRequest =
  | { type: 'source'; pixels: SourceImage; draftSize: number }
  | { type: 'render'; version: number; edits: Edits; draft: boolean }

export interface PreviewResult {
  version: number
  pixels: PixelData
  /** Of the rendered pixels, for the histogram display. */
  histogram: Histogram
}

/**
 * Main-thread side of preview.worker.ts. One per preview canvas.
 *
 * Latest wins: only one render runs at a time, and while it runs only the
 * newest request is kept. Dragging a slider therefore never builds a queue of
 * outdated renders; the preview just shows the newest edits as often as the
 * worker can keep up.
 */
export class PreviewRenderer {
  private worker = new Worker(new URL('./preview.worker.ts', import.meta.url), { type: 'module' })
  /** Bumped on every new source photo, so results for the previous one are ignored. */
  private version = 0
  private busy = false
  private pending: { edits: Edits; draft: boolean } | null = null

  constructor(onResult: (pixels: PixelData, histogram: Histogram) => void) {
    this.worker.onmessage = (event: MessageEvent<PreviewResult>) => {
      this.busy = false
      if (event.data.version === this.version) onResult(event.data.pixels, event.data.histogram)
      this.sendPending()
    }
    this.worker.onerror = (event) => console.error('Preview render failed', event.message)
  }

  /** Gives the worker new pixels to render from (a new photo, or a new crop/rotation). */
  setSource(pixels: SourceImage, draftSize: number) {
    this.version++
    // Send a copy: the caller keeps using its pixels (they are memoized).
    // List the fields by hand: 8-bit pixels are often a browser ImageData,
    // whose width/height are getters that `{ ...pixels }` would silently drop.
    const copy = {
      data: pixels.data.slice(),
      width: pixels.width,
      height: pixels.height,
    } as SourceImage
    const request: PreviewRequest = { type: 'source', pixels: copy, draftSize }
    this.worker.postMessage(request, [copy.data.buffer])
  }

  /** Asks for a render; replaces any request that hasn't started yet. */
  render(edits: Edits, draft: boolean) {
    this.pending = { edits, draft }
    if (!this.busy) this.sendPending()
  }

  dispose() {
    this.worker.terminate()
  }

  private sendPending() {
    if (!this.pending) return
    const request: PreviewRequest = { type: 'render', version: this.version, ...this.pending }
    this.worker.postMessage(request)
    this.pending = null
    this.busy = true
  }
}
