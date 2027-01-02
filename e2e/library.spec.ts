import { expect, test } from '@playwright/test'
import { expectThumbnail, thumbnail, uploadPhotos } from './helpers.ts'

const photos = [
  { name: 'red.jpg', width: 600, height: 400, color: '#c04040' },
  { name: 'blue.jpg', width: 400, height: 600, color: '#4040c0' },
]

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await uploadPhotos(page, photos)
  for (const { name } of photos) await expectThumbnail(page, name)
})

test('JPEGs have no RAW tag', async ({ page }) => {
  await expect(page.getByTitle('Camera RAW file')).toHaveCount(0)
})

test('uploaded photos are kept after a reload', async ({ page }) => {
  await page.reload()
  for (const { name } of photos) await expectThumbnail(page, name)
})

test('favorites can be filtered', async ({ page }) => {
  await page.getByRole('checkbox', { name: 'Select red.jpg' }).check()
  await page.getByRole('button', { name: '★ Favorite' }).click()
  await page.getByRole('button', { name: 'Favorites', exact: true }).click()
  await expect(thumbnail(page, 'red.jpg')).toBeVisible()
  await expect(thumbnail(page, 'blue.jpg')).toBeHidden()
})

test('deleting the selection asks first, then removes the photo', async ({ page }) => {
  await page.getByRole('checkbox', { name: 'Select red.jpg' }).check()
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(thumbnail(page, 'red.jpg')).toHaveCount(0)
  await expect(thumbnail(page, 'blue.jpg')).toBeVisible()
})

test('keyboard: select all, then clear', async ({ page }) => {
  await thumbnail(page, 'red.jpg').click()
  await page.keyboard.press('ControlOrMeta+a')
  await expect(page.getByText('2 of 2 selected')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByText('0 of 2 selected')).toBeVisible()
})

test('a favorite star stays highlighted under the mouse', async ({ page }) => {
  await page.getByRole('button', { name: 'Add to favorites' }).first().click()
  const star = page.getByRole('button', { name: 'Remove from favorites' })
  await star.hover()
  const color = (el: Element) => getComputedStyle(el).color
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim(),
  )
  // Compare through the browser, which turns both into rgb(...).
  const expected = await page.evaluate((c) => {
    const probe = document.createElement('span')
    probe.style.color = c
    document.body.append(probe)
    const value = getComputedStyle(probe).color
    probe.remove()
    return value
  }, accent)
  expect(await star.evaluate(color)).toBe(expected)
})
