import { useRef } from 'react'
import { Button } from '../../components/ui'
import { imageFilesFrom } from '../../lib/files'
import { usePhotos } from '../../state/photoContext'

/** Opens the system file picker and adds the chosen images to the library. */
export function UploadButton() {
  const { addPhotos } = usePhotos()
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      {/* The native input is hidden; our styled Button clicks it instead. */}
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addPhotos(imageFilesFrom(e.target.files))
          e.target.value = '' // allow picking the same file again
        }}
      />
      <Button variant="primary" onClick={() => inputRef.current?.click()}>
        Upload photos
      </Button>
    </>
  )
}
