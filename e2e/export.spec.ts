import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { expectThumbnail, jpegSize, openInDevelop, uploadPhotos } from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await uploadPhotos(page, [
    { name: 'wide.jpg', width: 3000, height: 2000, color: '#808080' },
    { name: 'tall.jpg', width: 800, height: 1200, color: '#a06040' },
  ])
  await expectThumbnail(page, 'tall.jpg')
})

test('Develop exports the cropped photo at full resolution', async ({ page }) => {
  await openInDevelop(page, 'wide.jpg')
  await page.getByRole('button', { name: 'Crop', exact: true }).click()
  await page
    .getByRole('group', { name: 'Aspect ratio' })
    .getByRole('button', { name: '1:1' })
    .click()
  await page.keyboard.press('Escape')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export' }).click(),
  ])
  expect(download.suggestedFilename()).toBe('wide-edited.jpg')
  // Full resolution: the 1:1 crop of a 3000×2000 photo, not the 1600px preview.
  // The crop ratio comes from the 1600×1067 preview, whose aspect is rounded,
  // so the full-size result can be 1px off.
  const { width, height } = jpegSize(await readFile(await download.path()))
  expect(height).toBe(2000)
  expect(Math.abs(width - 2000)).toBeLessThanOrEqual(1)
})

test('Library Save exports every selected photo', async ({ page }) => {
  await page.getByRole('button', { name: 'Select all' }).click()
  const names: string[] = []
  page.on('download', (download) => names.push(download.suggestedFilename()))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect.poll(() => names.sort()).toEqual(['tall-edited.jpg', 'wide-edited.jpg'])
})
