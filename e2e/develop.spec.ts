import { expect, test, type Page } from '@playwright/test'
import {
  canvasStats,
  expectBrightness,
  expectThumbnail,
  openInDevelop,
  uploadPhotos,
} from './helpers.ts'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await uploadPhotos(page, [
    { name: 'gray.jpg', width: 1200, height: 800, color: '#808080' },
    { name: 'green.jpg', width: 900, height: 600, color: '#40a040' },
  ])
  await expectThumbnail(page, 'green.jpg')
  await openInDevelop(page, 'gray.jpg')
})

const preview = (page: Page, name = 'gray.jpg') => page.getByRole('img', { name: `Edited ${name}` })
const photoName = (page: Page) =>
  page.getByRole('complementary', { name: 'Adjustments' }).getByRole('heading')

test('exposure brightens the preview; undo and redo step through it', async ({ page }) => {
  await expectBrightness(preview(page), (b) => b > 120 && b < 136)
  await page.getByLabel('Exposure').fill('1')
  await expectBrightness(preview(page), (b) => b > 150)

  await page.keyboard.press('ControlOrMeta+z')
  await expect(page.getByLabel('Exposure')).toHaveValue('0')
  await expectBrightness(preview(page), (b) => b < 136)

  await page.keyboard.press('ControlOrMeta+Shift+z')
  await expect(page.getByLabel('Exposure')).toHaveValue('1')
})

test('arrow keys move between photos', async ({ page }) => {
  await expect(photoName(page)).toHaveText('gray.jpg')
  await page.keyboard.press('ArrowRight')
  await expect(photoName(page)).toHaveText('green.jpg')
  await page.keyboard.press('ArrowLeft')
  await expect(photoName(page)).toHaveText('gray.jpg')
})

test('the filmstrip tags favorites', async ({ page }) => {
  const strip = page.getByRole('navigation', { name: 'Photos' })
  await expect(strip.getByTitle('Favorite')).toHaveCount(0)
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: 'Add to favorites' }).first().click()
  await page.getByRole('button', { name: 'Develop', exact: true }).click()
  await expect(strip.getByTitle('Favorite')).toHaveCount(1)
})

test('a square crop stays square when zoomed to 100%', async ({ page }) => {
  await page.getByRole('button', { name: 'Crop', exact: true }).click()
  await page
    .getByRole('group', { name: 'Aspect ratio' })
    .getByRole('button', { name: '1:1' })
    .click()
  await page.keyboard.press('Escape')
  await page.getByRole('group', { name: 'Zoom' }).getByRole('button', { name: '1:1' }).click()

  await expect.poll(async () => (await canvasStats(preview(page))).width).toBe(800)
  const stats = await canvasStats(preview(page))
  expect([stats.shownWidth, stats.shownHeight]).toEqual([800, 800])
})

test('before / after panes zoom together', async ({ page }) => {
  await page.getByRole('button', { name: 'Before / After' }).click()
  await page.getByRole('group', { name: 'Zoom' }).getByRole('button', { name: '1:1' }).click()
  for (const label of ['Original gray.jpg', 'Edited gray.jpg']) {
    await expect
      .poll(async () => (await canvasStats(page.getByRole('img', { name: label }))).shownWidth)
      .toBe(1200)
  }
})

test('another library photo can be the inspiration', async ({ page }) => {
  await page.getByRole('button', { name: 'Inspiration', exact: true }).click()
  await page.getByRole('group', { name: 'Library photos' }).getByRole('button').first().click()
  await expectBrightness(page.getByRole('img', { name: 'Inspiration: green.jpg' }), (b) => b > 0)
})

test('Develop remembers the last view', async ({ page }) => {
  await page.getByRole('button', { name: 'Before / After' }).click()
  await page.getByRole('button', { name: 'Library', exact: true }).click()
  await page.getByRole('button', { name: 'Develop', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Before' })).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: 'Develop', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Before' })).toBeVisible()
})

test('the histogram follows the edits', async ({ page }) => {
  // The gray photo is one tall bar; find where its top edge starts.
  const peak = () =>
    page
      .getByRole('img', { name: 'Histogram' })
      .locator('path')
      .first()
      .evaluate((path) => Number(/L(\d+) 0\.0/.exec(path.getAttribute('d') ?? '')?.[1]))
  await expect.poll(peak).toBeGreaterThan(120)
  expect(await peak()).toBeLessThan(136)
  await page.getByLabel('Exposure').fill('1')
  await expect.poll(peak).toBeGreaterThan(150)
})

test('the open photo can be favorited and deleted from Develop', async ({ page }) => {
  await page.getByRole('button', { name: 'Add to favorites' }).click()
  await expect(page.getByRole('button', { name: 'Remove from favorites' })).toBeVisible()

  // Deleting asks first, then shows the next photo.
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete photo' }).click()
  await expect(photoName(page)).toHaveText('green.jpg')

  // The Delete key works too; with no photos left, Develop says so.
  page.once('dialog', (dialog) => dialog.accept())
  await page.keyboard.press('Delete')
  await expect(page.getByText('Upload photos in the Library to start developing.')).toBeVisible()
})
