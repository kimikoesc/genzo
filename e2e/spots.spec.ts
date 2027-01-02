import { expect, test, type Locator, type Page } from '@playwright/test'
import { expectThumbnail, openInDevelop, uploadFiles } from './helpers.ts'

/** The dark dot's center, in 0–1 units of the photo. */
const DOT = { x: 0.4, y: 0.5 }

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  // A gray photo with one dark dot to remove.
  const base64 = await page.evaluate(async (dot) => {
    const canvas = new OffscreenCanvas(1200, 800)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, 1200, 800)
    ctx.fillStyle = '#101010'
    ctx.beginPath()
    ctx.arc(dot.x * 1200, dot.y * 800, 10, 0, 2 * Math.PI)
    ctx.fill()
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 })
    return btoa(String.fromCharCode(...new Uint8Array(await blob.arrayBuffer())))
  }, DOT)
  await uploadFiles(page, [
    { name: 'dot.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(base64, 'base64') },
  ])
  await expectThumbnail(page, 'dot.jpg')
  await openInDevelop(page, 'dot.jpg')
})

/** Brightness (red channel) of a canvas at the dot. */
const brightnessAtDot = (canvas: Locator) =>
  canvas.evaluate((element: HTMLCanvasElement, dot) => {
    const x = Math.round(dot.x * element.width)
    const y = Math.round(dot.y * element.height)
    return element.getContext('2d')!.getImageData(x, y, 1, 1).data[0]
  }, DOT)

const spotCount = (page: Page) => page.getByText(/^\d+ spots?$/)

test('a click removes a spot; Delete removes the spot, not the photo', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove spots' }).click()
  const canvas = page.getByRole('img', { name: 'Removing spots on dot.jpg' })
  await expect.poll(() => brightnessAtDot(canvas)).toBeLessThan(40)

  const overlay = page.getByRole('group', { name: /^Spots/ })
  const box = (await overlay.boundingBox())!
  await page.mouse.click(box.x + DOT.x * box.width, box.y + DOT.y * box.height)
  await expect(spotCount(page)).toHaveText('1 spot')
  await expect.poll(() => brightnessAtDot(canvas)).toBeGreaterThan(110)

  // Kept after leaving the tool.
  await page.getByRole('button', { name: 'Done' }).click()
  const edited = page.getByRole('img', { name: 'Edited dot.jpg' })
  await expect.poll(() => brightnessAtDot(edited)).toBeGreaterThan(110)

  // Delete on a focused spot must not reach the page-wide "delete photo" shortcut.
  let asked = false
  page.on('dialog', (dialog) => {
    asked = true
    void dialog.dismiss()
  })
  await page.getByRole('button', { name: 'Remove spots' }).click()
  await page.getByRole('button', { name: /^Spot 1\./ }).focus()
  await page.keyboard.press('Delete')
  await expect(spotCount(page)).toHaveText('0 spots')
  await expect.poll(() => brightnessAtDot(canvas)).toBeLessThan(40)
  expect(asked).toBe(false)
})

test('undo brings a removed spot back', async ({ page }) => {
  await page.getByRole('button', { name: 'Remove spots' }).click()
  const box = (await page.getByRole('group', { name: /^Spots/ }).boundingBox())!
  await page.mouse.click(box.x + DOT.x * box.width, box.y + DOT.y * box.height)
  await expect(spotCount(page)).toHaveText('1 spot')
  await page.getByRole('button', { name: 'Clear all' }).click()
  await expect(spotCount(page)).toHaveText('0 spots')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(spotCount(page)).toHaveText('1 spot')
})
