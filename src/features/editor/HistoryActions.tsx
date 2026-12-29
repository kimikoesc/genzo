import { IconButton } from '../../components/ui'
import styles from './EditActions.module.scss'

export interface HistoryActionsProps {
  onUndo: () => void
  onRedo: () => void
  canUndo: boolean
  canRedo: boolean
}

/** Undo / Redo buttons, shared by the Library toolbar and the Develop sidebar. */
export function HistoryActions({ onUndo, onRedo, canUndo, canRedo }: HistoryActionsProps) {
  return (
    <div className={styles.actions} role="group" aria-label="History">
      <IconButton label="Undo" title="Undo (⌘Z)" onClick={onUndo} disabled={!canUndo}>
        ↶
      </IconButton>
      <IconButton label="Redo" title="Redo (⇧⌘Z)" onClick={onRedo} disabled={!canRedo}>
        ↷
      </IconButton>
    </div>
  )
}
