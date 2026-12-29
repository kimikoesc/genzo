import type { Edits } from './edits'
import { DEFAULT_ENCODE, type EncodeOptions } from './render'

export interface RenderRequest {
  id: number
  blob: Blob
  edits: Edits
  options: EncodeOptions
}

export type RenderResponse = { id: number; blob: Blob } | { id: number; error: string }

/**
 * Promise-based wrapper around render.worker.ts. Each request gets an id so
 * replies can be matched to the right caller. The worker handles requests one
 * at a time, in order.
 */
let worker: Worker | null = null
let nextId = 0
const pending = new Map<number, { resolve: (blob: Blob) => void; reject: (error: Error) => void }>()

/** Starts the worker on first use, so pages that never render don't pay for it. */
function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = (event: MessageEvent<RenderResponse>) => {
      const response = event.data
      const callbacks = pending.get(response.id)
      pending.delete(response.id)
      if ('error' in response) callbacks?.reject(new Error(response.error))
      else callbacks?.resolve(response.blob)
    }
  }
  return worker
}

/**
 * Renders a photo with its edits to an image file in the background.
 * @param options size and format; defaults to a full-resolution JPEG (DEFAULT_ENCODE).
 */
export function renderInWorker(
  blob: Blob,
  edits: Edits,
  options: Partial<EncodeOptions> = {},
): Promise<Blob> {
  const id = nextId++
  const request: RenderRequest = { id, blob, edits, options: { ...DEFAULT_ENCODE, ...options } }
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    getWorker().postMessage(request)
  })
}
