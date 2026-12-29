/**
 * Writes a tiny, valid DNG (Adobe's open RAW format) in memory, so the RAW
 * tests need no large camera file in the repo. It's an uncompressed
 * "LinearRaw" DNG: already-demosaiced RGB, which LibRaw decodes like any RAW.
 *
 * DNG is TIFF underneath: an 8-byte header, a directory of tagged entries
 * (size, bit depth, color calibration...), then the pixel data.
 */

type TagType = 'byte' | 'ascii' | 'short' | 'long' | 'rational' | 'srational'

const TYPE_CODE: Record<TagType, number> = {
  byte: 1,
  ascii: 2,
  short: 3,
  long: 4,
  rational: 5,
  srational: 10,
}
const TYPE_SIZE: Record<TagType, number> = {
  byte: 1,
  ascii: 1,
  short: 2,
  long: 4,
  rational: 8,
  srational: 8,
}

interface Entry {
  tag: number
  type: TagType
  values: number[] | string
}

/**
 * XYZ → linear sRGB (D65). DNG's ColorMatrix1 maps XYZ to the camera's
 * colors, so this declares the "camera" to see plain linear sRGB.
 */
const XYZ_TO_SRGB = [3.2406, -1.5372, -0.4986, -0.9689, 1.8758, 0.0415, 0.0557, -0.204, 1.057]

/**
 * @param pixel returns linear-light [r, g, b] (0–1) for each pixel
 */
export function makeDng(
  width: number,
  height: number,
  pixel: (x: number, y: number) => [number, number, number],
): Buffer {
  const pixels = Buffer.alloc(width * height * 6)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const rgb = pixel(x, y)
      for (let c = 0; c < 3; c++) {
        pixels.writeUInt16LE(
          Math.round(Math.min(Math.max(rgb[c], 0), 1) * 65535),
          (y * width + x) * 6 + c * 2,
        )
      }
    }
  }

  const entries: Entry[] = [
    { tag: 254, type: 'long', values: [0] }, // NewSubfileType: the main image
    { tag: 256, type: 'long', values: [width] },
    { tag: 257, type: 'long', values: [height] },
    { tag: 258, type: 'short', values: [16, 16, 16] }, // BitsPerSample
    { tag: 259, type: 'short', values: [1] }, // Compression: none
    { tag: 262, type: 'short', values: [34892] }, // PhotometricInterpretation: LinearRaw
    { tag: 271, type: 'ascii', values: 'genzo' }, // Make
    { tag: 272, type: 'ascii', values: 'e2e' }, // Model
    { tag: 273, type: 'long', values: [0] }, // StripOffsets (filled in below)
    { tag: 274, type: 'short', values: [1] }, // Orientation: normal
    { tag: 277, type: 'short', values: [3] }, // SamplesPerPixel
    { tag: 278, type: 'long', values: [height] }, // RowsPerStrip: one strip
    { tag: 279, type: 'long', values: [pixels.length] }, // StripByteCounts
    { tag: 284, type: 'short', values: [1] }, // PlanarConfiguration: interleaved RGB
    { tag: 50706, type: 'byte', values: [1, 4, 0, 0] }, // DNGVersion 1.4
    { tag: 50708, type: 'ascii', values: 'genzo e2e' }, // UniqueCameraModel
    { tag: 50717, type: 'long', values: [65535] }, // WhiteLevel
    { tag: 50721, type: 'srational', values: XYZ_TO_SRGB }, // ColorMatrix1
    { tag: 50728, type: 'rational', values: [1, 1, 1] }, // AsShotNeutral: neutral white balance
    { tag: 50778, type: 'short', values: [21] }, // CalibrationIlluminant1: D65
  ]

  // Layout: header, directory, values too big to fit in an entry, pixels.
  // Sizes don't depend on the values, so work out where everything goes first...
  const directorySize = 2 + entries.length * 12 + 4
  let nextOffset = 8 + directorySize
  const extraOffsets = entries.map((entry) => {
    const size = encodeValues(entry).length
    if (size <= 4) return 0 // small values are stored inside the entry itself
    const offset = nextOffset
    nextOffset += size + (size % 2) // TIFF values start on even offsets
    return offset
  })
  const pixelOffset = nextOffset
  // ...then point StripOffsets at the pixels and encode everything for real.
  entries.find((e) => e.tag === 273)!.values = [pixelOffset]
  const encoded = entries.map(encodeValues)

  const file = Buffer.alloc(pixelOffset + pixels.length)
  file.write('II', 0, 'ascii') // little-endian
  file.writeUInt16LE(42, 2)
  file.writeUInt32LE(8, 4) // the directory starts right after the header
  file.writeUInt16LE(entries.length, 8)
  entries.forEach((entry, i) => {
    const at = 10 + i * 12
    const bytes = encoded[i]
    file.writeUInt16LE(entry.tag, at)
    file.writeUInt16LE(TYPE_CODE[entry.type], at + 2)
    file.writeUInt32LE(bytes.length / TYPE_SIZE[entry.type], at + 4)
    if (bytes.length <= 4) bytes.copy(file, at + 8)
    else {
      file.writeUInt32LE(extraOffsets[i], at + 8)
      bytes.copy(file, extraOffsets[i])
    }
  })
  file.writeUInt32LE(0, 10 + entries.length * 12) // no further directories
  pixels.copy(file, pixelOffset)
  return file
}

function encodeValues({ type, values }: Entry): Buffer {
  if (type === 'ascii') return Buffer.from(`${values}\0`, 'ascii')
  const numbers = values as number[]
  const out = Buffer.alloc(numbers.length * TYPE_SIZE[type])
  numbers.forEach((value, i) => {
    const at = i * TYPE_SIZE[type]
    if (type === 'byte') out.writeUInt8(value, at)
    else if (type === 'short') out.writeUInt16LE(value, at)
    else if (type === 'long') out.writeUInt32LE(value, at)
    else {
      // Fractions as numerator / 10000.
      const numerator = Math.round(value * 10000)
      if (type === 'rational') out.writeUInt32LE(numerator, at)
      else out.writeInt32LE(numerator, at)
      out.writeUInt32LE(10000, at + 4)
    }
  })
  return out
}
