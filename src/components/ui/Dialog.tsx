import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react'
import styles from './Dialog.module.scss'

export interface DialogProps {
  title: string
  children: ReactNode
  /** Buttons along the bottom. A `type="submit"` button submits (Enter works too). */
  actions: ReactNode
  onSubmit: () => void
  /** Esc, a click on the backdrop, or a Cancel button. */
  onClose: () => void
}

/**
 * Modal dialog built on the native <dialog>: the browser traps focus inside,
 * closes on Esc and dims the page. Shown while mounted; render it only when open.
 */
export function Dialog({ title, children, actions, onSubmit, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault() // the dialog closes by unmounting, not by the form's default
    onSubmit()
  }

  return (
    <dialog
      ref={ref}
      className={styles.dialog}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault() // React closes it by unmounting
        onClose()
      }}
      // A click directly on the <dialog> (not its content) is a click on the backdrop.
      onClick={(event) => event.target === ref.current && onClose()}
    >
      <form className={styles.form} onSubmit={handleSubmit}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <div className={styles.body}>{children}</div>
        <div className={styles.actions}>{actions}</div>
      </form>
    </dialog>
  )
}
