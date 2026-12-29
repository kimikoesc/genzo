import { FilePickerButton } from '../../components/ui'
import { ACCEPTED_FILE_TYPES, imageFilesFrom } from '../../lib/files'
import { usePhotos } from '../../state/photoContext'

/** Opens the system file picker and adds the chosen images to the library. */
export function UploadButton() {
  const { addPhotos } = usePhotos()

  return (
    <FilePickerButton
      variant="primary"
      accept={ACCEPTED_FILE_TYPES}
      multiple
      onFiles={(files) => addPhotos(imageFilesFrom(files))}
    >
      Upload photos
    </FilePickerButton>
  )
}
