import type { Edits } from './edits'

export interface RenderRequest {
  id: number
  blob: Blob
  edits: Edits
  maxSize: number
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
 * Renders a photo with its edits to a JPEG in the background.
 * @param maxSize longest side in pixels; Infinity (default) = full resolution.
 */
export function renderInWorker(blob: Blob, edits: Edits, maxSize = Infinity): Promise<Blob> {
  const id = nextId++
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    getWorker().postMessage({ id, blob, edits, maxSize } satisfies RenderRequest)
  })
}
