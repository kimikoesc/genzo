import { useEffect } from 'react'

/**
 * Maps a key combination to an action, e.g. { 'mod+shift+c': copy, escape: close }.
 * "mod" means Cmd on a Mac and Ctrl elsewhere. Keys are lowercase KeyboardEvent.key values.
 */
export type Shortcuts = Record<string, () => void>

/** Turns a key event into the same string format used in `Shortcuts`. */
export function comboOf(event: Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'shiftKey'>) {
  const parts: string[] = []
  if (event.metaKey || event.ctrlKey) parts.push('mod')
  if (event.shiftKey) parts.push('shift')
  parts.push(event.key.toLowerCase())
  return parts.join('+')
}

/** Text fields keep their normal keys: Backspace must delete text, not photos. */
function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable || target instanceof HTMLTextAreaElement) return true
  return (
    target instanceof HTMLInputElement && !['range', 'checkbox', 'button'].includes(target.type)
  )
}

/** Sliders, text fields and menus use the arrow keys themselves (e.g. to nudge a slider). */
function usesArrowKeys(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.matches('input, select, textarea, [role="slider"]')
}

/**
 * Runs the matching action when a shortcut is pressed anywhere on the page.
 * @param enabled false turns the shortcuts off, e.g. for a hidden view.
 */
export function useKeyboardShortcuts(shortcuts: Shortcuts, enabled = true) {
  useEffect(() => {
    if (!enabled) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (isTyping(event.target)) return
      // A modal dialog (e.g. export settings) owns the keyboard: Delete must not delete photos behind it.
      if (document.querySelector('dialog[open]')) return
      if (event.key.startsWith('Arrow') && usesArrowKeys(event.target)) return
      const action = shortcuts[comboOf(event)]
      if (!action) return
      event.preventDefault() // e.g. stop Cmd+A from selecting the page text
      action()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [shortcuts, enabled])
}
