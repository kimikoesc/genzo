import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { makeDng } from './fixtures/dng.ts'
import {
  confirmExport,
  expectBrightness,
  expectThumbnail,
  jpegSize,
  openInDevelop,
  uploadFiles,
} from './helpers.ts'

test('a RAW (DNG) file is decoded, edited and exported', async ({ page }) => {
  // Dark on the left, bright on the right.
  const dng = makeDng(240, 160, (x) => {
    const level = x < 120 ? 0.05 : 0.6
    return [level, level, level]
  })
  await page.goto('/')
  await uploadFiles(page, [{ name: 'test.dng', mimeType: 'image/x-adobe-dng', buffer: dng }])
  await expectThumbnail(page, 'test.dng')
  await expect(page.getByTitle('Camera RAW file')).toBeVisible()

  await openInDevelop(page, 'test.dng')
  await expect(
    page.getByRole('navigation', { name: 'Photos' }).getByTitle('Camera RAW file'),
  ).toBeVisible()
  const preview = page.getByRole('img', { name: 'Edited test.dng' })
  await expectBrightness(preview, (b) => b > 0)
  const before = await preview.evaluate((c: HTMLCanvasElement) => {
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data
    const at = (x: number) => d[(Math.floor(c.height / 2) * c.width + x) * 4]
    return { left: at(Math.floor(c.width / 4)), right: at(Math.floor((c.width * 3) / 4)) }
  })
  expect(before.right).toBeGreaterThan(before.left + 50)

  await page.getByRole('button', { name: 'Export' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), confirmExport(page)])
  expect(download.suggestedFilename()).toBe('test-edited.jpg')
  expect(jpegSize(await readFile(await download.path()))).toEqual({ width: 240, height: 160 })
})

test('a file that cannot be decoded says so instead of loading forever', async ({ page }) => {
  await page.goto('/')
  const garbage = Buffer.from('not really a raw file')
  await uploadFiles(page, [{ name: 'broken.dng', mimeType: 'image/x-adobe-dng', buffer: garbage }])
  await expect(page.getByRole('img', { name: "broken.dng: can't open this file" })).toBeVisible({
    timeout: 15_000,
  })

  await page.getByRole('img', { name: "broken.dng: can't open this file" }).click()
  await page.getByRole('button', { name: 'Develop', exact: true }).click()
  await expect(page.getByText("Can't open broken.dng.")).toBeVisible()
})
