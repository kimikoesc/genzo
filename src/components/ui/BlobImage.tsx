import { useEffect, useRef, type ImgHTMLAttributes } from 'react'

export interface BlobImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  /** Image data from IndexedDB or a file input. */
  blob: Blob
  /** Required for accessibility. Use "" for purely decorative images. */
  alt: string
}

/**
 * <img> for a Blob. Browsers can only show a Blob through a temporary
 * "blob:" URL, which holds memory until revoked. This component creates the URL
 * when mounted and revokes it on unmount, so the grid never leaks memory.
 */
export function BlobImage({ blob, alt, ...rest }: BlobImageProps) {
  const imgRef = useRef<HTMLImageElement>(null)

  useEffect(() => {
    const url = URL.createObjectURL(blob)
    // Set src directly on the element: no React state, so no extra re-render.
    if (imgRef.current) imgRef.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])

  return <img ref={imgRef} alt={alt} {...rest} />
}
