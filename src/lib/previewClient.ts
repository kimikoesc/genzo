import type { Edits } from './edits'
import type { PixelData } from './pipeline/types'

export type PreviewRequest =
  | { type: 'source'; pixels: PixelData; draftSize: number }
  | { type: 'render'; version: number; edits: Edits; draft: boolean }

export interface PreviewResult {
  version: number
  pixels: PixelData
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

  constructor(onResult: (pixels: PixelData) => void) {
    this.worker.onmessage = (event: MessageEvent<PreviewResult>) => {
      this.busy = false
      if (event.data.version === this.version) onResult(event.data.pixels)
      this.sendPending()
    }
    this.worker.onerror = (event) => console.error('Preview render failed', event.message)
  }

  /** Gives the worker new pixels to render from (a new photo, or a new crop/rotation). */
  setSource(pixels: PixelData, draftSize: number) {
    this.version++
    // Send a copy: the caller keeps using its pixels (they are memoized).
    const data = pixels.data.slice()
    const request: PreviewRequest = {
      type: 'source',
      pixels: { data, width: pixels.width, height: pixels.height },
      draftSize,
    }
    this.worker.postMessage(request, [data.buffer])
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
