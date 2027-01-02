import type { FloatImage } from './pipeline/types'

/**
 * Decodes a camera RAW file (CR2, NEF, ARW, DNG...) with LibRaw, compiled to
 * WebAssembly (the libraw-wasm package runs it in its own Web Worker).
 *
 * Output: sRGB colors with the camera's white balance, as floats from
 * LibRaw's 16-bit output. That's 65,536 levels per channel instead of JPEG's
 * 256, which is what lets shadows and highlights be pushed without banding.
 *
 * Tone and color: LibRaw's 16-bit output here is linear light (libraw-wasm
 * ignores the `gamm` option). cameraLook turns it into display values the way
 * a camera's own JPEG does (see there).
 *
 * Highlights are kept: LibRaw's auto-brighten would clip the brightest values
 * to white, so we turn it off and do the same brightening ourselves
 * (brightnessScale) without clipping. The brightest values end up above 1,
 * so lowering Exposure or Highlights can bring back detail in a bright sky.
 *
 * @param halfSize decode at half width and height: ~4x faster. Enough for
 *   previews and thumbnails; exports use the full size.
 */
export async function decodeRaw(blob: Blob, halfSize: boolean): Promise<FloatImage> {
  // Loaded on first use, so the ~1.4 MB decoder only downloads for RAW users.
  const { default: LibRaw } = await import('libraw-wasm')
  const raw = new LibRaw()
  try {
    await raw.open(new Uint8Array(await blob.arrayBuffer()), {
      halfSize,
      useCameraWb: true, // white balance as shot; the editor's sliders adjust from there
      outputColor: 1, // sRGB primaries, like JPEGs, so the editing stages behave the same
      outputBps: 16,
      noAutoBright: true, // brightened below instead, without clipping
      highlight: 2, // "blend": where only some color channels clipped, avoid pink/cyan highlights
    })
    const image = await raw.imageData()
    if (!image || image.colors !== 3) throw new Error('Unsupported RAW file')
    if (!(image.data instanceof Uint16Array)) throw new Error('Expected 16-bit RAW output')

    const data = cameraLook(toFloats(image.data, brightnessScale(image.data)))
    return { data, width: image.width, height: image.height }
  } finally {
    raw.dispose() // ends LibRaw's worker and frees its memory
  }
}

/**
 * Share of the brightest pixels that end up at or above white. LibRaw's own
 * auto-brighten uses 1%, but counted against the full sensor size even when
 * decoding at half size (as previews do), which in practice made it 4%. 4%
 * keeps the brightness the editor has always shown, now for exports too.
 */
const CLIPPED_SHARE = 0.04
/** At most 4 stops brighter, so a nearly black frame doesn't turn into noise. */
const MAX_SCALE = 16

/**
 * How much to brighten, like LibRaw's auto-brighten: for each color channel
 * find the level that only the brightest CLIPPED_SHARE of pixels exceed, and
 * scale the highest of those to white. `values` are interleaved RGB.
 */
export function brightnessScale(values: Uint16Array): number {
  const pixels = values.length / 3
  let white = 1
  for (let channel = 0; channel < 3; channel++) {
    const counts = new Uint32Array(65536)
    for (let i = channel; i < values.length; i += 3) counts[values[i]]++
    // Walk down from the top until CLIPPED_SHARE of the pixels are above us.
    let above = 0
    let level = 65535
    while (level > 0 && above + counts[level] <= pixels * CLIPPED_SHARE) above += counts[level--]
    white = Math.max(white, level)
  }
  return Math.min(Math.max(65535 / white, 1), MAX_SCALE)
}

/**
 * 16-bit values to floats where 1 is white, multiplied by `scale`. Nothing
 * is clipped: the brightest values simply end up above 1.
 */
export function toFloats(values: Uint16Array, scale: number): Float32Array {
  const out = new Float32Array(values.length)
  const factor = scale / 65535
  for (let i = 0; i < values.length; i++) out[i] = values[i] * factor
  return out
}

/** sRGB's approximate gamma: how displays expect values to be encoded. */
const GAMMA = 2.2
/** Rec. 709 / sRGB luminance weights. */
const LUMA = [0.2126, 0.7152, 0.0722]
/**
 * Base tone curve, brightness = TONE_WHITE * linear ^ TONE_POWER, fitted to a
 * Sony ARW's embedded camera JPEG. Shown as is, linear light crushed the
 * shadows (darkest 5%: 19 vs the camera's 37) and blew the highlights
 * (brightest 1%: 225 vs 185); the curve halves the error against the camera.
 */
const TONE_POWER = 0.59
const TONE_WHITE = 0.73

/**
 * Linear camera colors to display values, in place, like a camera's JPEG:
 * - Brightness: the pixel's linear luminance through the base tone curve.
 * - Color: each channel's ratio to the luminance raised to 1/GAMMA, as sRGB
 *   encoding does. Raw linear ratios exaggerate color differences: a slightly
 *   warm scene turned strongly yellow (blue/green 0.41 vs the camera's 0.61).
 * Values above white follow the same curve, so highlights stay recoverable.
 */
export function cameraLook(data: Float32Array): Float32Array {
  const rgb = [0, 0, 0]
  for (let i = 0; i < data.length; i += 3) {
    const y = LUMA[0] * data[i] + LUMA[1] * data[i + 1] + LUMA[2] * data[i + 2]
    if (y <= 0) continue
    for (let c = 0; c < 3; c++) rgb[c] = (data[i + c] / y) ** (1 / GAMMA)
    const y2 = LUMA[0] * rgb[0] + LUMA[1] * rgb[1] + LUMA[2] * rgb[2]
    const brightness = TONE_WHITE * y ** TONE_POWER
    for (let c = 0; c < 3; c++) data[i + c] = (rgb[c] * brightness) / y2
  }
  return data
}
