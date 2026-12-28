import { Button } from '../../components/ui'
import styles from './EditActions.module.scss'

export interface EditActionsProps {
  onCopy: () => void
  onPaste: () => void
  onReset: () => void
  canCopy: boolean
  canPaste: boolean
  canReset: boolean
}

/** Copy / Paste / Reset edits buttons, shared by the Library toolbar and the Develop sidebar. */
export function EditActions({
  onCopy,
  onPaste,
  onReset,
  canCopy,
  canPaste,
  canReset,
}: EditActionsProps) {
  return (
    <div className={styles.actions} role="group" aria-label="Edits">
      <Button variant="ghost" onClick={onCopy} disabled={!canCopy} title="Copy edits (⌘C)">
        Copy edits
      </Button>
      <Button
        variant="ghost"
        onClick={onPaste}
        disabled={!canPaste}
        title="Paste edits, except crop and rotation (⌘V)"
      >
        Paste edits
      </Button>
      <Button variant="ghost" onClick={onReset} disabled={!canReset}>
        Reset
      </Button>
    </div>
  )
}
