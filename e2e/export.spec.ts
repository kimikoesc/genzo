import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import {
  confirmExport,
  expectThumbnail,
  jpegSize,
  openInDevelop,
  pngSize,
  uploadPhotos,
} from './helpers.ts'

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

  await page.getByRole('button', { name: 'Export' }).click()
  const [download] = await Promise.all([page.waitForEvent('download'), confirmExport(page)])
  expect(download.suggestedFilename()).toBe('wide-edited.jpg')
  // Full resolution, and exactly square: the 1:1 crop of a 3000×2000 photo.
  expect(jpegSize(await readFile(await download.path()))).toEqual({ width: 2000, height: 2000 })
})

test('Library Save exports every selected photo', async ({ page }) => {
  await page.getByRole('button', { name: 'Select all' }).click()
  const names: string[] = []
  page.on('download', (download) => names.push(download.suggestedFilename()))
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await confirmExport(page)
  await expect.poll(() => names.sort()).toEqual(['tall-edited.jpg', 'wide-edited.jpg'])
})

test('export settings: PNG at a size limit, remembered next time', async ({ page }) => {
  await openInDevelop(page, 'wide.jpg')
  await page.getByRole('button', { name: 'Export' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    confirmExport(page, { format: 'PNG', size: '1080px' }),
  ])
  expect(download.suggestedFilename()).toBe('wide-edited.png')
  expect(pngSize(await readFile(await download.path()))).toEqual({ width: 1080, height: 720 })

  // The dialog opens with the last choices; Esc cancels without exporting.
  await page.reload()
  await openInDevelop(page, 'wide.jpg')
  await page.getByRole('button', { name: 'Export' }).click()
  const dialog = page.getByRole('dialog', { name: 'Export 1 photo' })
  await expect(dialog.getByRole('button', { name: 'PNG', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
})
