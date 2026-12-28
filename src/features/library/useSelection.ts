import { useState } from 'react'
import { clickSelection, emptySelection, type ClickModifiers } from './selection'

/**
 * Selection state for the photo grid.
 * @param orderedIds ids of the photos currently shown, in display order.
 */
export function useSelection(orderedIds: string[]) {
  const [state, setState] = useState(emptySelection)

  // Derived from the visible list, so deleted or filtered-out photos drop out automatically.
  const selectedIds = orderedIds.filter((id) => state.selected.has(id))

  return {
    selectedIds,
    isSelected: (id: string) => state.selected.has(id),
    click: (id: string, modifiers: ClickModifiers) =>
      setState((s) => clickSelection(s, id, orderedIds, modifiers)),
    selectAll: () => setState({ selected: new Set(orderedIds), anchor: null }),
    clear: () => setState(emptySelection),
  }
}
