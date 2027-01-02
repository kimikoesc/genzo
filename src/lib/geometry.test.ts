import { describe, expect, it } from 'vitest'
import {
  FULL_CROP,
  applyGeometryFloat,
  frameToSource,
  framedSize,
  sourceToFrame,
  type GeometryEdits,
} from './geometry'

describe('framedSize', () => {
  const straighten = 0

  it('keeps the size when nothing is cropped or rotated', () => {
    expect(framedSize(300, 200, { crop: FULL_CROP, rotation: 0, straighten })).toEqual({
      width: 300,
      height: 200,
    })
  })

  it('snaps a locked ratio exactly, even when the crop box is a pixel off', () => {
    // A "square" crop made on a rounded 1600×1067 preview of a 3000×2000 photo.
    const crop = { x: 0.1665, y: 0, width: 0.667, height: 1 }
    expect(framedSize(3000, 2000, { crop, rotation: 0, straighten })).toEqual({
      width: 2001,
      height: 2000,
    })
    expect(framedSize(3000, 2000, { crop, rotation: 0, straighten, cropAspect: 1 })).toEqual({
      width: 2000,
      height: 2000,
    })
  })

  it('swaps width and height for a 90° rotation', () => {
    expect(framedSize(300, 200, { crop: FULL_CROP, rotation: 90, straighten })).toEqual({
      width: 200,
      height: 300,
    })
  })

  it('applies the crop to the rotated frame', () => {
    const crop = { x: 0.25, y: 0, width: 0.5, height: 1 }
    expect(framedSize(300, 200, { crop, rotation: 90, straighten })).toEqual({
      width: 100,
      height: 300,
    })
  })
})

describe('sourceToFrame / frameToSource', () => {
  const source = { width: 300, height: 200 }
  const none: GeometryEdits = { crop: FULL_CROP, rotation: 0, straighten: 0 }
  const tilted: GeometryEdits = {
    crop: { x: 0.2, y: 0.1, width: 0.5, height: 0.6 },
    rotation: 90,
    straighten: 7,
  }

  it('changes nothing without geometry', () => {
    expect(sourceToFrame({ x: 0.3, y: 0.7 }, source, none)).toEqual({ x: 0.3, y: 0.7 })
  })

  it('turns the top-left corner to the top-right on a quarter turn', () => {
    const point = sourceToFrame({ x: 0, y: 0 }, source, { ...none, rotation: 90 })
    expect(point.x).toBeCloseTo(1, 6)
    expect(point.y).toBeCloseTo(0, 6)
  })

  it('round-trips with rotation, straighten and crop', () => {
    const framed = sourceToFrame({ x: 0.55, y: 0.4 }, source, tilted)
    const back = frameToSource(framed, source, tilted)
    expect(back.x).toBeCloseTo(0.55, 6)
    expect(back.y).toBeCloseTo(0.4, 6)
  })

  it('matches where applyGeometry actually moves a pixel', () => {
    const data = new Float32Array(source.width * source.height * 3)
    const [px, py] = [170, 90] // one bright pixel
    data.fill(1, (py * source.width + px) * 3, (py * source.width + px) * 3 + 3)
    const out = applyGeometryFloat({ data, ...source }, tilted)
    let brightest = 0
    for (let i = 0; i < out.data.length; i += 3)
      if (out.data[i] > out.data[brightest]) brightest = i
    const found = { x: (brightest / 3) % out.width, y: Math.floor(brightest / 3 / out.width) }

    const expected = sourceToFrame(
      { x: (px + 0.5) / source.width, y: (py + 0.5) / source.height },
      source,
      tilted,
    )
    expect(Math.abs(found.x + 0.5 - expected.x * out.width)).toBeLessThan(1.5)
    expect(Math.abs(found.y + 0.5 - expected.y * out.height)).toBeLessThan(1.5)
  })
})
