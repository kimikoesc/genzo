/**
 * Multiselect rules, written as a pure function so they are easy to test:
 * - click:             select only this photo
 * - Cmd/Ctrl + click:  add or remove this photo
 * - Shift + click:     add every photo between the last clicked one and this one
 */

export interface SelectionState {
  selected: Set<string>
  /** Last photo clicked without Shift; the start of a Shift range. */
  anchor: string | null
}

export interface ClickModifiers {
  /** Shift key held. */
  range: boolean
  /** Cmd (Mac) or Ctrl (Windows/Linux) held, or the photo's checkbox was clicked. */
  toggle: boolean
}

export const emptySelection: SelectionState = { selected: new Set(), anchor: null }

/**
 * @param orderedIds the photos in on-screen order, needed to know what "between" means.
 */
export function clickSelection(
  state: SelectionState,
  id: string,
  orderedIds: string[],
  modifiers: ClickModifiers,
): SelectionState {
  if (modifiers.range && state.anchor !== null) {
    const from = orderedIds.indexOf(state.anchor)
    const to = orderedIds.indexOf(id)
    if (from !== -1 && to !== -1) {
      const range = orderedIds.slice(Math.min(from, to), Math.max(from, to) + 1)
      return { selected: new Set([...state.selected, ...range]), anchor: state.anchor }
    }
  }

  if (modifiers.toggle) {
    const selected = new Set(state.selected)
    if (selected.has(id)) selected.delete(id)
    else selected.add(id)
    return { selected, anchor: id }
  }

  return { selected: new Set([id]), anchor: id }
}
