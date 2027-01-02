import { expect, test, type Locator, type Page } from '@playwright/test'
import { expectThumbnail, openInDevelop, uploadFiles } from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  // A light backdrop with a dark, cool shadow over its right half.
  const base64 = await page.evaluate(async () => {
    const canvas = new OffscreenCanvas(1200, 800)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#c8b8a0'
    ctx.fillRect(0, 0, 1200, 800)
    ctx.fillStyle = '#5a5a6a'
    ctx.fillRect(700, 0, 500, 800)
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 })
    return btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())))
  })
  await uploadFiles(page, [
    { name: 'shadow.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') },
  ])
  await expectThumbnail(page, 'shadow.jpg')
  await openInDevelop(page, 'shadow.jpg')
})

/** Average brightness (red channel) of a canvas at a point, in 0–1 units. */
const brightnessAt = (canvas: Locator, x: number, y: number) =>
  canvas.evaluate(
    (element: HTMLCanvasElement, point) =>
      element
        .getContext('2d')!
        .getImageData(
          Math.round(point.x * element.width),
          Math.round(point.y * element.height),
          1,
          1,
        ).data[0],
    { x, y },
  )

/** Drags the brush along points given in 0–1 units of the photo. */
async function paint(page: Page, points: [number, number][]) {
  const box = (await page.getByRole('application').boundingBox())!
  const at = ([x, y]: [number, number]) => [box.x + x * box.width, box.y + y * box.height] as const
  await page.mouse.move(...at(points[0]))
  await page.mouse.down()
  for (const point of points.slice(1)) await page.mouse.move(...at(point), { steps: 10 })
  await page.mouse.up()
}

test('a brush mask with Match lighting lifts a shadow to the lit area', async ({ page }) => {
  await page.getByRole('button', { name: 'New brush mask' }).click()
  await page.getByRole('slider', { name: 'Brush size' }).fill('15')
  const canvas = page.getByRole('img', { name: 'Painting a mask on shadow.jpg' })
  await expect.poll(() => brightnessAt(canvas, 0.8, 0.5)).toBeLessThan(110)

  // Cover the shadow (x > 0.58), then match it to the lit left side.
  await paint(page, [
    [0.7, 0.05],
    [0.7, 0.95],
    [0.85, 0.95],
    [0.85, 0.05],
    [0.97, 0.05],
    [0.97, 0.95],
  ])
  await page.getByRole('button', { name: 'Match lighting' }).click()
  const box = (await page.getByRole('application').boundingBox())!
  await page.mouse.click(box.x + 0.25 * box.width, box.y + 0.5 * box.height)

  await expect(page.getByRole('slider', { name: 'Match lighting' })).toHaveValue('100')
  const lit = await brightnessAt(canvas, 0.25, 0.5)
  await expect.poll(() => brightnessAt(canvas, 0.8, 0.5)).toBeGreaterThan(lit - 15)

  // Undo takes the Match lighting step back, then the stroke.
  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByRole('slider', { name: 'Match lighting' })).toHaveCount(0)
  await expect.poll(() => brightnessAt(canvas, 0.8, 0.5)).toBeLessThan(110)
})
