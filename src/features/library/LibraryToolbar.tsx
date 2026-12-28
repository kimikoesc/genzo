import { Button, SegmentedControl } from '../../components/ui'
import styles from './LibraryToolbar.module.scss'

export type LibraryFilter = 'all' | 'favorites'

export interface LibraryToolbarProps {
  selectedCount: number
  totalCount: number
  /** True when every selected photo is already a favorite, so the button un-favorites. */
  allSelectedAreFavorites: boolean
  filter: LibraryFilter
  onFilterChange: (filter: LibraryFilter) => void
  onSelectAll: () => void
  onClearSelection: () => void
  /** Opens the editor; enabled only when exactly one photo is selected. */
  onEdit: () => void
  onFavorite: () => void
  onSave: () => void
  onDelete: () => void
}

/** Bar above the grid: filter, selection count, and actions for the selected photos. */
export function LibraryToolbar({
  selectedCount,
  totalCount,
  allSelectedAreFavorites,
  filter,
  onFilterChange,
  onSelectAll,
  onClearSelection,
  onEdit,
  onFavorite,
  onSave,
  onDelete,
}: LibraryToolbarProps) {
  const nothingSelected = selectedCount === 0

  return (
    <div className={styles.toolbar}>
      <div className={styles.filter}>
        <SegmentedControl
          label="Show"
          value={filter}
          onChange={onFilterChange}
          options={[
            { value: 'all', label: 'All' },
            { value: 'favorites', label: 'Favorites' },
          ]}
        />
      </div>

      <span className={styles.count}>
        {selectedCount} of {totalCount} selected
      </span>

      <Button variant="ghost" onClick={onSelectAll} disabled={totalCount === 0}>
        Select all
      </Button>
      <Button variant="ghost" onClick={onClearSelection} disabled={nothingSelected}>
        Clear
      </Button>

      <div className={styles.actions}>
        <Button variant="primary" onClick={onEdit} disabled={selectedCount !== 1}>
          Edit
        </Button>
        <Button onClick={onFavorite} disabled={nothingSelected}>
          {allSelectedAreFavorites && !nothingSelected ? '☆ Unfavorite' : '★ Favorite'}
        </Button>
        <Button onClick={onSave} disabled={nothingSelected}>
          Save
        </Button>
        <Button variant="danger" onClick={onDelete} disabled={nothingSelected}>
          Delete
        </Button>
      </div>
    </div>
  )
}
