import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from '../../edits'
import { lightCurve } from './light'

const curve = (changes: Partial<Edits>) => lightCurve({ ...DEFAULT_EDITS, ...changes })
const samples = Array.from({ length: 101 }, (_, i) => i / 100)

describe('lightCurve', () => {
  it('is the identity with default edits', () => {
    const f = curve({})
    for (const x of samples) expect(f(x)).toBeCloseTo(x, 6)
  })

  it('exposure +1 stop brightens midtones, -1 darkens them', () => {
    expect(curve({ exposure: 1 })(0.5)).toBeGreaterThan(0.5)
    expect(curve({ exposure: -1 })(0.5)).toBeLessThan(0.5)
  })

  it('contrast pushes shadows down and highlights up, keeping the midtone', () => {
    const f = curve({ contrast: 100 })
    expect(f(0.25)).toBeLessThan(0.25)
    expect(f(0.75)).toBeGreaterThan(0.75)
    expect(f(0.5)).toBeCloseTo(0.5, 6)
  })

  it('shadows only affect the dark half, highlights only the bright half', () => {
    expect(curve({ shadows: 100 })(0.25)).toBeGreaterThan(0.25)
    expect(curve({ shadows: 100 })(0.75)).toBeCloseTo(0.75, 6)
    expect(curve({ highlights: -100 })(0.75)).toBeLessThan(0.75)
    expect(curve({ highlights: -100 })(0.25)).toBeCloseTo(0.25, 6)
  })

  // A curve that goes down anywhere would swap tones (dark becomes lighter than light).
  const extremes: Partial<Edits>[] = [
    { exposure: 5 },
    { exposure: -5 },
    ...(['contrast', 'highlights', 'shadows', 'whites', 'blacks'] as const).flatMap((key) => [
      { [key]: 100 },
      { [key]: -100 },
    ]),
  ]
  it.each(extremes)('never decreases at the extreme %o', (changes) => {
    const f = curve(changes)
    for (let i = 1; i < samples.length; i++) {
      expect(f(samples[i])).toBeGreaterThanOrEqual(f(samples[i - 1]) - 1e-9)
    }
  })
})

describe('highlight recovery', () => {
  const curveFor = (changes: Partial<Edits>) => lightCurve({ ...DEFAULT_EDITS, ...changes })

  it('brings values above white back below 1, keeping their order', () => {
    const recover = curveFor({ highlights: -100 })
    expect(recover(1.5)).toBeLessThan(1)
    expect(recover(3)).toBeLessThan(1)
    expect(recover(3)).toBeGreaterThan(recover(1.5)) // brighter stays brighter: detail survives
  })

  it('leaves shadows and midtones alone', () => {
    expect(curveFor({ highlights: -100 })(0.3)).toBeCloseTo(0.3, 5)
  })

  it('lets lower exposure reveal values above white', () => {
    expect(curveFor({ exposure: -1 })(1.3)).toBeLessThan(1)
  })
})
