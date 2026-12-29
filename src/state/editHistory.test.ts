import { describe, expect, it } from 'vitest'
import { DEFAULT_EDITS, type Edits } from '../lib/edits'
import { EMPTY_HISTORY, MERGE_WINDOW_MS, recordEdit, stepHistory } from './editHistory'

const withExposure = (exposure: number): Edits => ({ ...DEFAULT_EDITS, exposure })

describe('editHistory', () => {
  it('merges a slider drag (same setting, quick succession) into one step', () => {
    let history = EMPTY_HISTORY
    history = recordEdit(history, withExposure(0), ['exposure'], 1000)
    history = recordEdit(history, withExposure(0.1), ['exposure'], 1050)
    history = recordEdit(history, withExposure(0.2), ['exposure'], 1100)
    expect(history.past).toEqual([withExposure(0)])
  })

  it('starts a new step for another setting, after a pause, or for multi-setting edits', () => {
    let history = EMPTY_HISTORY
    history = recordEdit(history, withExposure(0), ['exposure'], 0)
    history = recordEdit(history, withExposure(1), ['contrast'], 10)
    history = recordEdit(history, withExposure(1), ['contrast'], 10 + MERGE_WINDOW_MS)
    history = recordEdit(history, withExposure(1), ['exposure', 'contrast'], 2 * MERGE_WINDOW_MS)
    history = recordEdit(history, withExposure(1), ['exposure', 'contrast'], 2 * MERGE_WINDOW_MS)
    expect(history.past).toHaveLength(5)
  })

  it('undoes and redoes, round trip', () => {
    const history = recordEdit(EMPTY_HISTORY, withExposure(0), ['exposure'], 0)
    const undone = stepHistory(history, withExposure(1), 'undo')!
    expect(undone.edits).toEqual(withExposure(0))
    const redone = stepHistory(undone.history, undone.edits, 'redo')!
    expect(redone.edits).toEqual(withExposure(1))
    expect(redone.history.past).toEqual([withExposure(0)])
    expect(redone.history.future).toEqual([])
  })

  it('returns null when there is nothing to undo or redo', () => {
    expect(stepHistory(EMPTY_HISTORY, DEFAULT_EDITS, 'undo')).toBeNull()
    expect(stepHistory(EMPTY_HISTORY, DEFAULT_EDITS, 'redo')).toBeNull()
  })

  it('clears redo after a new edit', () => {
    const history = recordEdit(EMPTY_HISTORY, withExposure(0), ['exposure'], 0)
    const undone = stepHistory(history, withExposure(1), 'undo')!
    const edited = recordEdit(undone.history, undone.edits, ['contrast'], 5000)
    expect(edited.future).toEqual([])
  })

  it('never merges the first edit after an undo into the previous drag', () => {
    let history = recordEdit(EMPTY_HISTORY, withExposure(0), ['exposure'], 0)
    history = stepHistory(history, withExposure(1), 'undo')!.history
    history = recordEdit(history, withExposure(0), ['exposure'], 10)
    expect(history.past).toEqual([withExposure(0)])
  })
})
