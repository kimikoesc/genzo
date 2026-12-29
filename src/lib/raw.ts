import type { FloatImage } from './pipeline/types'

/**
 * Decodes a camera RAW file (CR2, NEF, ARW, DNG...) with LibRaw, compiled to
 * WebAssembly (the libraw-wasm package runs it in its own Web Worker).
 *
 * Output: sRGB colors with the camera's white balance, as 0–1 floats from
 * LibRaw's 16-bit output. That's 65,536 levels per channel instead of JPEG's
 * 256, which is what lets shadows and highlights be pushed without banding.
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
      outputColor: 1, // sRGB, like JPEGs, so the editing stages behave the same
      outputBps: 16,
      gamm: [1 / 2.4, 12.92], // sRGB tone curve: values come out gamma-encoded like a JPEG
    })
    const image = await raw.imageData()
    if (!image || image.colors !== 3) throw new Error('Unsupported RAW file')

    const max = image.bits === 16 ? 65535 : 255
    const data = new Float32Array(image.width * image.height * 3)
    for (let i = 0; i < data.length; i++) data[i] = image.data[i] / max
    return { data, width: image.width, height: image.height }
  } finally {
    raw.dispose() // ends LibRaw's worker and frees its memory
  }
}
