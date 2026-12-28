/**
 * RGB ↔ HSL conversion (all values 0–1, except hue in degrees 0–360).
 * HSL splits a color into Hue (which color), Saturation (how colorful) and
 * Lightness, which is the natural space for "make the blues darker".
 *
 * Both functions write into an `out` array instead of returning a new one:
 * they run for every pixel, and skipping millions of small allocations per
 * render keeps the slider smooth.
 */

export function rgbToHsl(r: number, g: number, b: number, out: number[]): void {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const lightness = (max + min) / 2
  const delta = max - min

  if (delta === 0) {
    out[0] = 0 // gray: hue is undefined, 0 by convention
    out[1] = 0
    out[2] = lightness
    return
  }

  let hue: number
  if (max === r) hue = ((g - b) / delta) % 6
  else if (max === g) hue = (b - r) / delta + 2
  else hue = (r - g) / delta + 4
  hue *= 60
  if (hue < 0) hue += 360

  out[0] = hue
  out[1] = delta / (1 - Math.abs(2 * lightness - 1))
  out[2] = lightness
}

export function hslToRgb(h: number, s: number, l: number, out: number[]): void {
  const chroma = (1 - Math.abs(2 * l - 1)) * s
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - chroma / 2

  // The hue circle is split into six 60° sectors. In each, one channel is at
  // full chroma, one at x (rising or falling) and one at 0.
  switch (Math.floor(h / 60) % 6) {
    case 0:
      return setRgb(out, chroma + m, x + m, m)
    case 1:
      return setRgb(out, x + m, chroma + m, m)
    case 2:
      return setRgb(out, m, chroma + m, x + m)
    case 3:
      return setRgb(out, m, x + m, chroma + m)
    case 4:
      return setRgb(out, x + m, m, chroma + m)
    default:
      return setRgb(out, chroma + m, m, x + m)
  }
}

function setRgb(out: number[], r: number, g: number, b: number): void {
  out[0] = r
  out[1] = g
  out[2] = b
}
