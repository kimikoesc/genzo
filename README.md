# genzo

A local-first photo editor built with React, TypeScript and SCSS. Photos never leave the browser:
they are stored in IndexedDB and every edit is computed on the device.

## Features

- **Library**: upload by button or drag and drop, filter favorites, multi-select (click, Shift,
  Cmd/Ctrl) to delete, favorite, save or copy/paste/reset edits.
- **Develop**: editing panels next to the photo, a filmstrip of all photos, zoom and pan.
  - Crop (free or fixed aspect), rotate in 90° steps, straighten.
  - Spot removal: click a blemish to heal or clone it from a nearby area picked automatically,
    or drag the source circle to choose your own.
  - Brush masks: paint an area and give it its own exposure, contrast, shadows, white balance
    and saturation. Match lighting lifts a shadow to a lit area you click, keeping the texture.
  - White balance (temperature, tint), light (exposure, contrast, highlights, shadows, whites,
    blacks), tone curve (RGB, red, green, blue), color (vibrance, saturation), HSL per color band,
    clarity, vignette, grain.
  - Compare original vs edited, or another library photo (as inspiration) vs the edit, side by side.
  - Preview background colors; light and dark theme.
- **Undo/redo** per photo; a whole slider drag is one step.
- **RAW files** (CR2, CR3, NEF, ARW, DNG, RAF, ORF, RW2...) decoded in the browser with
  [LibRaw](https://www.libraw.org/) compiled to WebAssembly, and edited as floats.
- **Export**: full-resolution JPEGs with all edits applied, rendered in a Web Worker.

## Keyboard shortcuts

| Key                       | Where    | Action                                |
| ------------------------- | -------- | ------------------------------------- |
| `G` / `D`                 | Anywhere | Library / Develop                     |
| `Cmd/Ctrl+A`, `Esc`       | Library  | Select all / clear                    |
| `Delete` / `Backspace`    | Library  | Delete selected (confirms)            |
| `Cmd/Ctrl+C` / `+V`       | Both     | Copy / paste edits                    |
| `Cmd/Ctrl+Z` / `+Shift+Z` | Both     | Undo / redo edits                     |
| `←` / `→`                 | Develop  | Previous / next photo                 |
| `\`                       | Develop  | Toggle before/after                   |
| `Esc`                     | Develop  | Leave crop, spot or mask mode         |
| `Space` + drag            | Develop  | Pan while zoomed in spot or mask mode |

## Scripts

| Command          | What it does                   |
| ---------------- | ------------------------------ |
| `npm run dev`    | Start the dev server           |
| `npm run build`  | Type-check and build for prod  |
| `npm run lint`   | Run ESLint                     |
| `npm run format` | Format all files with Prettier |
| `npm test`       | Run unit tests with Vitest     |
| `npm run e2e`    | Run browser tests (Playwright) |

## Testing

- **Unit tests** (Vitest, `src/**/*.test.ts`): the image pipeline, geometry, crop math, undo
  history and reducer. They run in Node, which is why `lib/` has no React or DOM code.
- **End-to-end tests** (Playwright, `e2e/`): a real Chromium clicks through the production build:
  upload, library, Develop, undo/redo, crop, compare, export and RAW. Test photos are drawn in
  the page, and the RAW test writes a tiny DNG in memory (`e2e/fixtures/dng.ts`), so the repo
  has no binary fixtures. Run `npx playwright install chromium` once before `npm run e2e`.
- **CI** (`.github/workflows/ci.yml`) runs lint, formatting, unit tests, the build and the
  end-to-end tests on every pull request.

## Architecture

```
src/
  components/ui/   Reusable, app-agnostic controls (Button, Slider, Panel, SegmentedControl...)
  features/
    library/       Grid, selection, upload
    editor/        Develop view: preview, zoom, panels, crop, compare, filmstrip
    export/        Full-res export and edited thumbnails
  hooks/           Small generic hooks (stored state, theme, keyboard shortcuts)
  lib/             Plain TypeScript, no React: data types, storage, geometry, image pipeline
    pipeline/      The color pipeline and its stages
  state/           Photo store: reducer + context + IndexedDB sync
  styles/          theme.css (all colors), _variables.scss (sizes), global styles
```

The rule of thumb: **`lib/` knows nothing about React, and components contain no image math.**
That keeps the pipeline unit-testable in Node and the components easy to read.

### Data model

A `Photo` is the original file `blob` plus an `edits` object (`lib/edits.ts`). Edits are plain,
immutable JSON: sliders, crop rectangle, curve points. The original is never changed; every view
is recomputed from `blob + edits`. That makes copy/paste (copy the object), reset (replace it
with `DEFAULT_EDITS`) and persistence (store the object) trivial.

### State

`state/photoReducer.ts` is a pure reducer (unit tested) behind a React context. `PhotoProvider`
loads photos from IndexedDB once and writes back only photos whose object changed since the last
render. Edit-only changes are batched (500 ms), and pending edits are copied to localStorage when
the page is hidden, because browsers may abort IndexedDB writes during unload.

### Rendering pipeline

```
blob ──decode + downscale──▶ pixels ──applySpots──▶ ──applyGeometry──▶ framed ──applyEdits──▶ canvas / JPEG
         (lib/loadImage)           (spot removal)    (crop, rotate,             (color stages)
                                                      straighten)
```

Brush masks run as a color stage (`masks`, after sharpening): each mask's strokes are drawn as a
soft 0–1 mask at render size, its adjustments run on the box around it, and the result is blended
in by mask strength. Match lighting multiplies each pixel by (reference color ÷ lightly blurred
color): the blur stands in for the light falling on the surface, so a shadow's darkness and color
cast are undone while finer texture stays (`lib/masks.ts`).

Spots are stored in 0–1 units of the original photo and applied before crop and rotation, so
reframing never moves them (`lib/spots.ts`; `sourceToFrame` / `frameToSource` in
`lib/geometry.ts` convert positions for the on-screen circles).

`applyEdits` converts 8-bit pixels to 0–1 floats once, runs each stage in order, and converts
back. RAW files (`lib/raw.ts`) arrive as 16-bit values and stay floats from the decoder to the
final 8-bit output, so their extra shadow and highlight detail survives every adjustment. The
canvas only holds 8 bits, so RAW resizing and crop/rotate use plain-JS versions
(`pipeline/resample.ts`, `applyGeometryFloat`). The stages are:

`whiteBalance → light → toneCurve → color → hsl → clarity → vignette → grain`

Each stage is a small function in `lib/pipeline/stages/` that skips itself when its sliders are
at zero. Some techniques, all explained in code comments:

- **Lookup tables** (`lut.ts`): per-pixel curves (light, tone curve) are precomputed into
  1024-entry tables, so each pixel is an array lookup instead of math.
- **Monotone cubic tone curve** (`curve.ts`): smooth through every point, never overshoots.
- **HSL bands** use per-degree hue tables with smooth overlap between neighboring colors.
- **Clarity** is local contrast: the difference from a fast box blur (`blur.ts`, running sums,
  cost independent of radius), weighted toward midtones.

### Performance

- The editor works on a preview of at most 1600 px, and the last few decoded previews stay in
  memory. Geometry is memoized, so color sliders only rerun the color stages.
- White balance, light and tone curve only depend on each channel's own value, and the 8-bit
  input has 256 values per channel. They run once on a 256-step ramp to build one exact lookup
  table, applied while converting to floats: one pass instead of four.
- The preview renders in a Web Worker (`lib/preview.worker.ts`), so the page never freezes.
  Requests are "latest wins": while a render runs only the newest request waits, so a fast
  slider drag never builds a queue. Each change first renders an 800 px draft; the full preview
  follows once the edits are still for 150 ms.
- Each photo gets a 640 px thumbnail, made once and stored with it, so the library and
  filmstrip never decode full-size originals.
- Exports and thumbnails run the same pipeline in a second worker (`lib/render.worker.ts`).

### Theming

All colors are CSS variables in `styles/theme.css` (dark by default, light under
`[data-theme='light']`). Components only reference variables, so a new theme is one block of
variables. Sizes are rem-based tokens in `styles/_variables.scss`.

## Limitations

- RAW files are decoded with the camera's white balance and LibRaw's default auto-brightness,
  which clips about 1% of the brightest pixels, so blown highlights can't be fully recovered.
- RAW decoding takes about a second for a preview and a few seconds for a full-size export.
- Exports are 8-bit JPEGs.
- Undo history lives in memory: it is gone after a reload.
