import { expect, type Locator, type Page } from '@playwright/test'

export interface TestPhoto {
  name: string
  width: number
  height: number
  /** CSS color the photo is filled with. */
  color: string
}

/**
 * Uploads JPEGs drawn in the page through the real file input, like a user
 * picking files. Drawing them avoids committing binary fixtures.
 */
export async function uploadPhotos(page: Page, photos: TestPhoto[]) {
  const files = await page.evaluate(async (photos) => {
    return Promise.all(
      photos.map(async ({ name, width, height, color }) => {
        const canvas = new OffscreenCanvas(width, height)
        const ctx = canvas.getContext('2d')!
        ctx.fillStyle = color
        ctx.fillRect(0, 0, width, height)
        const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 })
        const bytes = new Uint8Array(await blob.arrayBuffer())
        return { name, base64: btoa(String.fromCharCode(...bytes)) }
      }),
    )
  }, photos)
  await uploadFiles(
    page,
    files.map(({ name, base64 }) => ({
      name,
      mimeType: 'image/jpeg',
      buffer: Buffer.from(base64, 'base64'),
    })),
  )
}

export async function uploadFiles(
  page: Page,
  files: { name: string; mimeType: string; buffer: Buffer }[],
) {
  await page.locator('input[type=file]').first().setInputFiles(files)
}

/** A library card or filmstrip thumbnail, found by its alt text (the file name). */
export const thumbnail = (page: Page, name: string) => page.locator(`img[alt="${name}"]`).first()

/** Waits until a photo's thumbnail has been generated and loaded. */
export async function expectThumbnail(page: Page, name: string) {
  await expect
    .poll(() => thumbnail(page, name).evaluate((img: HTMLImageElement) => img.naturalWidth), {
      timeout: 30_000,
    })
    .toBeGreaterThan(0)
}

/** Selects a photo in the library and opens the Develop tab. */
export async function openInDevelop(page: Page, name: string) {
  await thumbnail(page, name).click()
  await page.getByRole('button', { name: 'Develop', exact: true }).click()
}

/** Average brightness (0–255) and size of what a preview canvas currently shows. */
export function canvasStats(canvas: Locator) {
  return canvas.evaluate((element: HTMLCanvasElement) => {
    const { width, height } = element
    const data = element.getContext('2d')!.getImageData(0, 0, width, height).data
    let sum = 0
    for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2]
    const box = element.getBoundingClientRect()
    return {
      width,
      height,
      shownWidth: Math.round(box.width),
      shownHeight: Math.round(box.height),
      brightness: Math.round(sum / (data.length / 4) / 3),
    }
  })
}

/** Waits until the canvas has been drawn and its average brightness meets `check`. */
export async function expectBrightness(canvas: Locator, check: (brightness: number) => boolean) {
  await expect
    .poll(async () => check((await canvasStats(canvas)).brightness), { timeout: 15_000 })
    .toBe(true)
}

/** Width × height of a JPEG, read from its start-of-frame marker. */
export function jpegSize(bytes: Buffer): { width: number; height: number } {
  for (let i = 2; i < bytes.length;) {
    const marker = bytes[i + 1]
    if (marker >= 0xc0 && marker <= 0xc2) {
      return { height: bytes.readUInt16BE(i + 5), width: bytes.readUInt16BE(i + 7) }
    }
    i += 2 + bytes.readUInt16BE(i + 2)
  }
  throw new Error('Not a JPEG')
}

/** Confirms the export dialog (opened by Export or Save), optionally changing its settings first. */
export async function confirmExport(
  page: Page,
  { format, size }: { format?: 'JPEG' | 'PNG'; size?: string } = {},
) {
  const dialog = page.getByRole('dialog')
  if (format) await dialog.getByRole('button', { name: format, exact: true }).click()
  if (size) await dialog.getByRole('button', { name: size, exact: true }).click()
  await dialog.getByRole('button', { name: 'Export', exact: true }).click()
}

/** Width × height of a PNG, from its header. */
export function pngSize(bytes: Buffer): { width: number; height: number } {
  if (bytes.toString('ascii', 1, 4) !== 'PNG') throw new Error('Not a PNG')
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}
