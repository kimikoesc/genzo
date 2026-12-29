import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS } from './edits'
import { createPreset, parsePresets } from './presets'

describe('createPreset', () => {
  it('keeps the look and leaves out the framing', () => {
    const preset = createPreset('  Warm  ', {
      ...DEFAULT_EDITS,
      temperature: 30,
      crop: { x: 0.1, y: 0.1, width: 0.5, height: 0.5 },
      rotation: 90,
    })
    expect(preset.name).toBe('Warm')
    expect(preset.edits.temperature).toBe(30)
    expect(preset.edits).not.toHaveProperty('crop')
    expect(preset.edits).not.toHaveProperty('rotation')
  })
})

describe('parsePresets', () => {
  it('reads saved presets back', () => {
    const preset = createPreset('Warm', DEFAULT_EDITS)
    expect(parsePresets(JSON.stringify([preset]))).toEqual([preset])
  })

  it('skips anything that is not a preset', () => {
    expect(parsePresets(null)).toEqual([])
    expect(parsePresets('not json')).toEqual([])
    expect(parsePresets('{"id":"a"}')).toEqual([])
    expect(parsePresets('[null, {"id":"a","name":"A"}, {"id":"b","name":"B","edits":{}}]')).toEqual(
      [{ id: 'b', name: 'B', edits: {} }],
    )
  })
})
