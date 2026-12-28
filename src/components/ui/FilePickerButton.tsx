import { useRef, type ReactNode } from 'react'
import { Button, type ButtonVariant } from './Button'

export interface FilePickerButtonProps {
  /** Called with the chosen files (an empty list if the picker was cancelled). */
  onFiles: (files: FileList | null) => void
  /** File types the picker shows, e.g. "image/*". */
  accept?: string
  multiple?: boolean
  variant?: ButtonVariant
  children: ReactNode
}

/**
 * A Button that opens the system file picker. The native file input can't be
 * styled, so it stays hidden and the Button clicks it.
 */
export function FilePickerButton({
  onFiles,
  accept,
  multiple = false,
  variant,
  children,
}: FilePickerButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => {
          onFiles(e.target.files)
          e.target.value = '' // allow picking the same file again
        }}
      />
      <Button variant={variant} onClick={() => inputRef.current?.click()}>
        {children}
      </Button>
    </>
  )
}
