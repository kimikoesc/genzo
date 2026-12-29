/**
 * Web Worker that renders the editor preview, so the color pipeline (up to
 * ~100 ms per render) never freezes sliders, scrolling or zoom.
 *
 * It keeps the photo's pixels between renders, so each render request only
 * carries the edits. See previewClient.ts for the main-thread side.
 */
import { scaleImage } from './loadImage'
import { applyEdits } from './pipeline/applyEdits'
import type { SourceImage } from './pipeline/types'
import type { PreviewRequest, PreviewResult } from './previewClient'

let full: SourceImage | null = null
let draft: SourceImage | null = null

self.onmessage = (event: MessageEvent<PreviewRequest>) => {
  const request = event.data
  if (request.type === 'source') {
    full = request.pixels
    draft = scaleImage(full, request.draftSize)
    return
  }
  if (!full || !draft) return

  const pixels = applyEdits(request.draft ? draft : full, request.edits)
  const result: PreviewResult = { version: request.version, pixels }
  // Transfer the buffer instead of copying it: the main thread gets it for free.
  self.postMessage(result, { transfer: [pixels.data.buffer] })
}
