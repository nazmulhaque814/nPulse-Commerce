
import { useEffect, useRef, useState } from 'react'
import './OrderPhotos.css'

function OrderPhotos({ files, onChange }) {
  const [previews, setPreviews] = useState([])
  const inputRef = useRef(null)

  useEffect(() => {
    const nextPreviews = files.map((file) => ({
      file,
      url: URL.createObjectURL(file),
    }))

    setPreviews(nextPreviews)

    return () => {
      nextPreviews.forEach((preview) => URL.revokeObjectURL(preview.url))
    }
  }, [files])

  function handleFiles(event) {
    const selectedFiles = Array.from(event.target.files || [])
    const validFiles = selectedFiles.filter((file) =>
      ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(file.type),
    )

    if (validFiles.length > 0) {
      onChange([...files, ...validFiles])
    }

    event.target.value = ''
  }

  function removePhoto(index) {
    onChange(files.filter((_, fileIndex) => fileIndex !== index))
  }

  return (
    <div className="order-photos">
      <div className="order-photos-heading">
        <span>Product Photos</span>
        <small>{files.length} photos</small>
      </div>

      <div className="order-photos-grid">
        {previews.map((preview, index) => (
          <div className="order-photo-item" key={`${preview.file.name}-${index}`}>
            <img src={preview.url} alt={preview.file.name} />

            <button
              type="button"
              className="order-photo-remove"
              onClick={() => removePhoto(index)}
              aria-label={`Remove ${preview.file.name}`}
              title="Remove photo"
            >
              ×
            </button>
          </div>
        ))}

        <button
          type="button"
          className="order-photo-add"
          onClick={() => inputRef.current?.click()}
        >
          <span>＋</span>
          <strong>Add Photos</strong>
          <small>JPG, PNG, WEBP, GIF</small>
        </button>
      </div>

      <input
        ref={inputRef}
        className="order-photo-input"
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        multiple
        onChange={handleFiles}
        aria-label="Choose product photos"
      />
    </div>
  )
}

export default OrderPhotos
