/**
 * Web Worker that renders edited photos off the main thread. A full-resolution
 * render can take seconds; running it here keeps sliders and clicks responsive.
 * Messages: { id, blob, edits, options } in → { id, blob } or { id, error } out.
 */
import { renderEdited } from './render'
import type { RenderRequest, RenderResponse } from './renderClient'

self.onmessage = async (event: MessageEvent<RenderRequest>) => {
  const { id, blob, edits, options } = event.data
  let response: RenderResponse
  try {
    response = { id, blob: await renderEdited(blob, edits, options) }
  } catch (error) {
    response = { id, error: String(error) }
  }
  self.postMessage(response)
}
