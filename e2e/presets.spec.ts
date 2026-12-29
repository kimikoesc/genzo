import { expect, test } from '@playwright/test'
import { expectThumbnail, openInDevelop, uploadPhotos } from './helpers.ts'

test('a preset saved in Develop applies to many photos in the Library', async ({ page }) => {
  await page.goto('/')
  await uploadPhotos(page, [
    { name: 'a.jpg', width: 600, height: 400, color: '#808080' },
    { name: 'b.jpg', width: 600, height: 400, color: '#808080' },
    { name: 'c.jpg', width: 600, height: 400, color: '#808080' },
  ])
  await expectThumbnail(page, 'c.jpg')

  // Save a look in Develop.
  await openInDevelop(page, 'a.jpg')
  await page.getByLabel('Exposure').fill('1')
  await page.getByLabel('Preset name').fill('Bright')
  await page.getByLabel('Preset name').press('Enter')
  await expect(
    page
      .getByRole('list', { name: 'Presets' })
      .getByRole('button', { name: 'Bright', exact: true }),
  ).toBeVisible()

  // Presets survive a reload.
  await page.reload()
  await page.getByRole('checkbox', { name: 'Select b.jpg' }).check()
  await page.getByRole('checkbox', { name: 'Select c.jpg' }).check()
  await page.getByRole('combobox', { name: 'Apply preset' }).selectOption({ label: 'Bright' })

  // Undo / redo act on the whole selection, so the preset comes off both and back.
  await expect(page.getByRole('button', { name: 'Undo' })).toBeEnabled()
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Redo' }).click()

  for (const name of ['b.jpg', 'c.jpg']) {
    await openInDevelop(page, name)
    await expect(page.getByLabel('Exposure')).toHaveValue('1')
    await page.getByRole('button', { name: 'Library', exact: true }).click()
  }
})

test('a preset can be applied in Develop and deleted', async ({ page }) => {
  await page.goto('/')
  await uploadPhotos(page, [
    { name: 'a.jpg', width: 600, height: 400, color: '#808080' },
    { name: 'b.jpg', width: 600, height: 400, color: '#808080' },
  ])
  await expectThumbnail(page, 'b.jpg')
  await openInDevelop(page, 'a.jpg')
  await page.getByLabel('Contrast').fill('40')
  await page.getByLabel('Preset name').fill('Punchy')
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await page.keyboard.press('ArrowRight')
  await page
    .getByRole('list', { name: 'Presets' })
    .getByRole('button', { name: 'Punchy', exact: true })
    .click()
  await expect(page.getByLabel('Contrast')).toHaveValue('40')

  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete preset Punchy' }).click()
  await expect(page.getByText("Save this photo's look to use it on others.")).toBeVisible()
})
