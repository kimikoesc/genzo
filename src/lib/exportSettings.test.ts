import { describe, expect, it } from 'vitest'
import { DEFAULT_EXPORT_SETTINGS, exportFileName, parseExportSettings } from './exportSettings'

describe('parseExportSettings', () => {
  it('reads saved settings back', () => {
    const settings = { format: 'png', quality: 80, maxSize: 2048 } as const
    expect(parseExportSettings(JSON.stringify(settings))).toEqual(settings)
  })

  it('falls back to defaults for missing or invalid values', () => {
    expect(parseExportSettings(null)).toEqual(DEFAULT_EXPORT_SETTINGS)
    expect(parseExportSettings('not json')).toEqual(DEFAULT_EXPORT_SETTINGS)
    expect(parseExportSettings('{"format":"gif","quality":500,"maxSize":123}')).toEqual({
      format: 'jpeg',
      quality: 100,
      maxSize: null,
    })
  })
})

describe('exportFileName', () => {
  it('replaces the extension to match the format', () => {
    expect(exportFileName('beach.ARW', 'jpeg')).toBe('beach-edited.jpg')
    expect(exportFileName('beach.photo.png', 'png')).toBe('beach.photo-edited.png')
    expect(exportFileName('IMG_0001.HEIC', 'jpeg')).toBe('IMG_0001-edited.jpg')
    expect(exportFileName('no-extension', 'jpeg')).toBe('no-extension-edited.jpg')
  })
})
