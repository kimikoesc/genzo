import { useState } from 'react'
import { lockedRatio, presetPixelRatio, type AspectPreset } from '../../lib/crop'
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts'
import { useStoredState } from '../../hooks/useStoredState'
import { DEFAULT_EDITS, type Edits, type Mask, type Spot } from '../../lib/edits'
import type { Histogram as HistogramData } from '../../lib/pipeline/histogram'
import { pastableEdits, type EditsClipboard } from '../../lib/editsClipboard'
import { frameToSource, rotatedSize } from '../../lib/geometry'
import type { Photo } from '../../lib/photo'
import { Button, IconButton, SegmentedControl, SwatchPicker } from '../../components/ui'
import { usePhotos } from '../../state/photoContext'
import type { Presets } from '../../hooks/usePresets'
import { PresetsPanel } from '../presets/PresetsPanel'
import { CompareView, type CompareMode } from './compare/CompareView'
import { Histogram } from './Histogram'
import { CropPanel } from './crop/CropPanel'
import { EditActions } from './EditActions'
import { HistoryActions } from './HistoryActions'
import { useExport } from '../export/useExport'
import { CropView } from './crop/CropView'
import { DEFAULT_SPOT_BRUSH, type SpotBrush } from './spots/spotBrush'
import { SpotPanel } from './spots/SpotPanel'
import { SpotView } from './spots/SpotView'
import { DEFAULT_MASK_BRUSH, type MaskBrush } from './masks/maskBrush'
import { MaskPanel } from './masks/MaskPanel'
import { MaskView } from './masks/MaskView'
import { Filmstrip } from './Filmstrip'
import { ColorPanel } from './panels/ColorPanel'
import { DetailPanel } from './panels/DetailPanel'
import { EffectsPanel } from './panels/EffectsPanel'
import { HslPanel } from './panels/HslPanel'
import { LightPanel } from './panels/LightPanel'
import { ToneCurvePanel } from './panels/ToneCurvePanel'
import { WhiteBalancePanel } from './panels/WhiteBalancePanel'
import { PreviewViewport } from './PreviewViewport'
import { PREVIEW_BACKGROUNDS, usePreviewBackground } from './usePreviewBackground'
import { usePreviewPixels } from './usePreviewPixels'
import { useViewSync } from './useViewSync'
import styles from './EditorView.module.scss'

export interface EditorViewProps {
  /** The photo being developed. */
  photo: Photo
  /** Called when another photo is picked in the filmstrip. */
  onSelectPhoto: (id: string) => void
  clipboard: EditsClipboard
  presets: Presets
}

/**
 * The Develop screen: photo preview in the middle, adjustment panels on the
 * right and a filmstrip carousel of all photos at the bottom.
 */
export function EditorView({ photo, onSelectPhoto, clipboard, presets }: EditorViewProps) {
  const { photos, updateEdits, undo, redo, canUndo, canRedo, setFavorite, deletePhotos } =
    usePhotos()
  const { pixels, failed } = usePreviewPixels(photo.blob)
  // Zoom and pan carry over between the preview, spot and mask modes; a new photo starts at Fit.
  const view = useViewSync(photo.id)

  // Every panel reports changes for the open photo through this one function.
  const handleChange = (changes: Partial<Edits>) => updateEdits([photo.id], changes)

  // The active tool (crop or spot removal) belongs to one photo: storing its id
  // means picking another photo in the filmstrip leaves it automatically, without an effect.
  type Tool = 'crop' | 'spots' | 'masks'
  const [activeTool, setActiveTool] = useState<{ photoId: string; tool: Tool } | null>(null)
  const tool = activeTool?.photoId === photo.id ? activeTool.tool : null
  const cropping = tool === 'crop'
  const removingSpots = tool === 'spots'
  const paintingMasks = tool === 'masks'
  const toggleTool = (name: Tool, on: boolean) =>
    setActiveTool(on ? { photoId: photo.id, tool: name } : null)
  // Spot removal: the brush for new spots, and the selected spot (spot ids are
  // unique, so a selection from another photo simply matches nothing).
  const [spotBrush, setSpotBrush] = useState<SpotBrush>(DEFAULT_SPOT_BRUSH)
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null)
  // Drags on a spot merge into one undo step; adding or removing one is always its own step.
  const handleSpotsChange = (spots: Spot[], separateStep = false) =>
    updateEdits([photo.id], { spots }, { separateStep })
  // Masks: the brush, the mask being edited, and Match lighting's "click a reference" state.
  const [maskBrush, setMaskBrush] = useState<MaskBrush>(DEFAULT_MASK_BRUSH)
  const [selectedMaskId, setSelectedMaskId] = useState<string | null>(null)
  const [showMask, setShowMask] = useState(true)
  const [pickingReference, setPickingReference] = useState(false)
  const picking = pickingReference && paintingMasks
  const handleMasksChange = (masks: Mask[], separateStep = false) =>
    updateEdits([photo.id], { masks }, { separateStep })
  /** Match lighting: the clicked point (on the framed photo) becomes the mask's lit reference. */
  const matchLighting = (point: { x: number; y: number }) => {
    setPickingReference(false)
    if (!pixels) return
    const reference = { ...frameToSource(point, pixels, photo.edits), radius: maskBrush.radius }
    handleMasksChange(
      photo.edits.masks.map((m) =>
        m.id === selectedMaskId
          ? { ...m, reference, adjustments: { ...m.adjustments, lighting: 100 } }
          : m,
      ),
      true,
    )
  }
  const [aspect, setAspect] = useState<AspectPreset>('free')
  // Remembered between visits, like the preview background.
  const [viewMode, setViewMode] = useStoredState<'edited' | CompareMode>(
    'genzo-develop-view',
    ['edited', 'before-after', 'inspiration'],
    () => 'edited',
  )
  const previewBackground = usePreviewBackground()
  // The latest render's histogram, tagged with its photo so a switch never
  // shows the previous photo's graph. In crop mode it keeps the last one.
  const [histogram, setHistogram] = useState<{ photoId: string; data: HistogramData } | null>(null)
  const handleHistogram = (data: HistogramData) => setHistogram({ photoId: photo.id, data })
  const { openExport, exportDialog, exporting, progressLabel } = useExport()

  const copyEdits = () => clipboard.copy(photo.edits)
  const pasteEdits = () => {
    if (clipboard.copied) handleChange(pastableEdits(clipboard.copied))
  }
  /** Moves to the previous (-1) or next (+1) photo in the filmstrip, stopping at the ends. */
  const goToPhoto = (step: number) => {
    const index = photos.findIndex((p) => p.id === photo.id)
    const next = photos[index + step]
    if (next) onSelectPhoto(next.id)
  }

  /** Deletes the open photo after asking, then shows its neighbor (the next one, or else the previous). */
  const deletePhoto = () => {
    if (!window.confirm(`Delete ${photo.name}? This can't be undone.`)) return
    const index = photos.findIndex((p) => p.id === photo.id)
    const neighbor = photos[index + 1] ?? photos[index - 1]
    if (neighbor) onSelectPhoto(neighbor.id)
    deletePhotos([photo.id])
  }

  useKeyboardShortcuts({
    'mod+z': () => undo([photo.id]),
    'mod+shift+z': () => redo([photo.id]),
    'mod+y': () => redo([photo.id]),
    arrowleft: () => goToPhoto(-1),
    arrowright: () => goToPhoto(1),
    // Lightroom's before/after key.
    '\\': () => setViewMode((mode) => (mode === 'before-after' ? 'edited' : 'before-after')),
    escape: () => setActiveTool(null),
    'mod+c': copyEdits,
    'mod+v': pasteEdits,
    delete: deletePhoto,
    backspace: deletePhoto,
  })

  const frame = pixels && rotatedSize(pixels.width, pixels.height, photo.edits.rotation)
  const frameAspect = frame ? frame.width / frame.height : 1

  /** What the main area shows: an active tool wins, then the chosen compare mode, else the zoomable preview. */
  const renderStage = () => {
    if (failed) {
      return (
        <p className={styles.loading}>
          Can't open {photo.name}. If it's a RAW file, this camera format may not be supported.
        </p>
      )
    }
    if (!pixels) return <p className={styles.loading}>Loading…</p>
    if (cropping) {
      return (
        <CropView
          pixels={pixels}
          edits={photo.edits}
          label={`Cropping ${photo.name}`}
          onCropChange={(crop) => {
            // Keep the exact ratio in step with the aspect lock. Only send it when it
            // changes, so a whole drag still counts as one undo step (one setting).
            const cropAspect = presetPixelRatio(aspect, frameAspect) ?? undefined
            handleChange(cropAspect === photo.edits.cropAspect ? { crop } : { crop, cropAspect })
          }}
          ratio={lockedRatio(aspect, frameAspect)}
        />
      )
    }
    if (removingSpots) {
      return (
        <SpotView
          pixels={pixels}
          edits={photo.edits}
          label={`Removing spots on ${photo.name}`}
          brush={spotBrush}
          selectedId={selectedSpotId}
          onSelect={setSelectedSpotId}
          onSpotsChange={handleSpotsChange}
          onHistogram={handleHistogram}
          sync={view}
        />
      )
    }
    if (paintingMasks) {
      return (
        <MaskView
          pixels={pixels}
          edits={photo.edits}
          label={`Painting a mask on ${photo.name}`}
          maskId={selectedMaskId}
          brush={maskBrush}
          showMask={showMask}
          picking={picking}
          onPick={matchLighting}
          onMasksChange={handleMasksChange}
          onHistogram={handleHistogram}
          sync={view}
        />
      )
    }
    if (viewMode !== 'edited') {
      return (
        <CompareView photo={photo} pixels={pixels} mode={viewMode} onHistogram={handleHistogram} />
      )
    }
    return (
      <PreviewViewport
        sync={view}
        pixels={pixels}
        edits={photo.edits}
        label={`Edited ${photo.name}`}
        onHistogram={handleHistogram}
      />
    )
  }

  return (
    <div className={styles.editor}>
      <div className={styles.canvasArea}>
        <div className={styles.toolbar}>
          <div className={styles.viewSwitch}>
            <SegmentedControl
              label="View"
              value={viewMode}
              onChange={setViewMode}
              options={[
                { value: 'edited', label: 'Edited' },
                { value: 'before-after', label: 'Before / After' },
                { value: 'inspiration', label: 'Inspiration' },
              ]}
            />
          </div>
          <div className={styles.backgroundPicker}>
            <SwatchPicker
              label="Preview background"
              swatches={PREVIEW_BACKGROUNDS}
              value={previewBackground.background}
              onChange={previewBackground.setBackground}
            />
          </div>
        </div>
        <div className={styles.stage} style={{ background: previewBackground.color }}>
          {renderStage()}
        </div>
      </div>

      <aside className={styles.sidebar} aria-label="Adjustments">
        <div className={styles.sidebarHeader}>
          <Histogram histogram={histogram?.photoId === photo.id ? histogram.data : null} />
          <div className={styles.titleRow}>
            <h2 className={styles.name}>{photo.name}</h2>
            <div className={styles.photoActions}>
              <IconButton
                label={photo.favorite ? 'Remove from favorites' : 'Add to favorites'}
                active={photo.favorite}
                onClick={() => setFavorite([photo.id], !photo.favorite)}
              >
                {photo.favorite ? '★' : '☆'}
              </IconButton>
              <IconButton label="Delete photo" onClick={deletePhoto}>
                <TrashIcon />
              </IconButton>
            </div>
            <HistoryActions
              onUndo={() => undo([photo.id])}
              onRedo={() => redo([photo.id])}
              canUndo={canUndo(photo.id)}
              canRedo={canRedo(photo.id)}
            />
            <Button variant="primary" onClick={() => openExport([photo])} disabled={exporting}>
              {progressLabel ?? 'Export'}
            </Button>
          </div>
          <EditActions
            onCopy={copyEdits}
            onPaste={pasteEdits}
            onReset={() => handleChange(DEFAULT_EDITS)}
            canCopy
            canPaste={clipboard.copied !== null}
            canReset
          />
        </div>
        <PresetsPanel
          {...presets}
          edits={photo.edits}
          onApply={(preset) => handleChange(preset.edits)}
        />
        <CropPanel
          edits={photo.edits}
          onChange={handleChange}
          cropping={cropping}
          onCroppingChange={(on) => toggleTool('crop', on)}
          aspect={aspect}
          onAspectChange={setAspect}
          frameAspect={frameAspect}
        />
        <SpotPanel
          spots={photo.edits.spots}
          onSpotsChange={handleSpotsChange}
          active={removingSpots}
          onActiveChange={(on) => toggleTool('spots', on)}
          brush={spotBrush}
          onBrushChange={setSpotBrush}
          selectedId={selectedSpotId}
          onSelect={setSelectedSpotId}
        />
        <MaskPanel
          masks={photo.edits.masks}
          onMasksChange={handleMasksChange}
          active={paintingMasks}
          onActiveChange={(on) => toggleTool('masks', on)}
          selectedId={selectedMaskId}
          onSelect={setSelectedMaskId}
          brush={maskBrush}
          onBrushChange={setMaskBrush}
          showMask={showMask}
          onShowMaskChange={setShowMask}
          picking={picking}
          onPickingChange={setPickingReference}
        />
        <WhiteBalancePanel edits={photo.edits} onChange={handleChange} />
        <LightPanel edits={photo.edits} onChange={handleChange} />
        <ToneCurvePanel edits={photo.edits} onChange={handleChange} />
        <ColorPanel edits={photo.edits} onChange={handleChange} />
        <HslPanel edits={photo.edits} onChange={handleChange} />
        <DetailPanel edits={photo.edits} onChange={handleChange} />
        <EffectsPanel edits={photo.edits} onChange={handleChange} />
      </aside>

      {exportDialog}

      <div className={styles.filmstrip}>
        <Filmstrip photos={photos} currentId={photo.id} onSelect={onSelectPhoto} />
      </div>
    </div>
  )
}

/** A line-drawn trash can in the text color (an emoji would render in color). */
function TrashIcon() {
  return (
    <svg width="1em" height="1em" viewBox="0 0 16 16" aria-hidden="true">
      <path
        d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.5 6.5v5M9.5 6.5v5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
