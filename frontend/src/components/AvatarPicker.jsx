import { useCallback, useEffect, useRef, useState } from 'react'
import CameraCapture from './CameraCapture'
import {
  AlertCircle,
  Camera,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Loader2,
  RotateCcw,
  RotateCw,
  UploadCloud,
  X,
  ZoomIn,
} from 'lucide-react'

const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp']
const VIEW = 320
const OUTPUT = 512

function formatError(message) {
  return message || 'That image could not be used.'
}

/** Modal for choosing and cropping a profile photo. Calls onApply(blob). */
export default function AvatarPicker({ onClose, onApply }) {
  const [step, setStep] = useState('source')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [url, setUrl] = useState('')
  const [urlOpen, setUrlOpen] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [image, setImage] = useState(null)
  const [objectUrl, setObjectUrl] = useState('')
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [offset, setOffset] = useState({ x: 0, y: 0 })
  const [drag, setDrag] = useState(false)
  const fileRef = useRef(null)
  const previewRef = useRef(null)
  const dragRef = useRef(null)
  const pinchRef = useRef(null)

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [objectUrl])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const loadFile = useCallback(
    (file) => {
      setError('')
      if (!file) return
      if (!ACCEPTED.includes((file.type || '').toLowerCase())) {
        setError('Choose a JPG, PNG or WEBP image.')
        return
      }
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      const nextUrl = URL.createObjectURL(file)
      setObjectUrl(nextUrl)
      const img = new Image()
      img.onload = () => {
        setImage(img)
        setZoom(1)
        setRotation(0)
        setOffset({ x: 0, y: 0 })
        setStep('crop')
      }
      img.onerror = () => {
        setError('That file could not be opened as an image.')
        URL.revokeObjectURL(nextUrl)
      }
      img.src = nextUrl
    },
    [objectUrl],
  )

  async function loadUrl() {
    setError('')
    const target = url.trim()
    if (!/^https?:\/\/\S+$/i.test(target)) {
      setError('Enter a valid image link starting with http:// or https://.')
      return
    }
    setBusy(true)
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      setImage(img)
      setUrl('')
      setZoom(1)
      setRotation(0)
      setOffset({ x: 0, y: 0 })
      setStep('crop')
      setBusy(false)
    }
    img.onerror = () => {
      setError('That link could not be loaded. The image host may block direct use.')
      setBusy(false)
    }
    img.src = target
  }

  function fitSize() {
    if (!image) return { width: VIEW, height: VIEW }
    const scale = Math.min(VIEW / image.naturalWidth, VIEW / image.naturalHeight)
    return { width: image.naturalWidth * scale, height: image.naturalHeight * scale }
  }

  const draw = useCallback(
    (canvas, size) => {
      if (!image || !canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const ratio = size / VIEW
      ctx.clearRect(0, 0, size, size)
      ctx.fillStyle = '#f1f2f1'
      ctx.fillRect(0, 0, size, size)
      ctx.save()
      ctx.translate(size / 2 + offset.x * ratio, size / 2 + offset.y * ratio)
      ctx.rotate((rotation * Math.PI) / 180)
      ctx.scale(zoom, zoom)
      const { width, height } = fitSize()
      ctx.drawImage(image, -width / 2, -height / 2, width, height)
      ctx.restore()
    },
    [image, offset, rotation, zoom],
  )

  useEffect(() => {
    const canvas = previewRef.current
    if (!canvas || step !== 'crop') return
    canvas.width = 64
    canvas.height = 64
    draw(canvas, 64)
  }, [draw, step])

  function apply() {
    const canvas = document.createElement('canvas')
    canvas.width = OUTPUT
    canvas.height = OUTPUT
    draw(canvas, OUTPUT)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setError('Could not prepare the cropped image. Try again.')
          return
        }
        onApply(blob)
      },
      'image/jpeg',
      0.92,
    )
  }

  function reset() {
    setZoom(1)
    setRotation(0)
    setOffset({ x: 0, y: 0 })
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0) return
    event.currentTarget.setPointerCapture?.(event.pointerId)
    dragRef.current = { x: event.clientX, y: event.clientY, ox: offset.x, oy: offset.y }
    setDrag(true)
  }

  function onPointerMove(event) {
    if (!dragRef.current) return
    const dx = event.clientX - dragRef.current.x
    const dy = event.clientY - dragRef.current.y
    setOffset({ x: dragRef.current.ox + dx, y: dragRef.current.oy + dy })
  }

  function onPointerUp() {
    dragRef.current = null
    setDrag(false)
  }

  function onWheel(event) {
    event.preventDefault()
    setZoom((current) => Math.min(3, Math.max(0.5, current - event.deltaY * 0.002)))
  }

  function onTouchStart(event) {
    if (event.touches.length !== 2) return
    const [a, b] = event.touches
    pinchRef.current = { distance: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), zoom }
  }

  function onTouchMove(event) {
    if (event.touches.length !== 2 || !pinchRef.current) return
    event.preventDefault()
    const [a, b] = event.touches
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
    const next = pinchRef.current.zoom * (distance / pinchRef.current.distance)
    setZoom(Math.min(3, Math.max(0.5, next)))
  }

  const size = fitSize()

  function handleCameraCapture(blob) {
    const type = (blob.type || 'image/jpeg').toLowerCase()
    const extension = type === 'image/png' ? 'png' : type === 'image/webp' ? 'webp' : 'jpg'
    const file = new File([blob], `camera.${extension}`, { type })
    setCameraOpen(false)
    loadFile(file)
  }

  if (cameraOpen) {
    return <CameraCapture onClose={() => setCameraOpen(false)} onCapture={handleCameraCapture} />
  }

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div
        className="avatar-modal fade-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-modal-title"
        onMouseDown={(event) => event.stopPropagation()}
        onDragOver={(event) => {
          if (step !== 'source') return
          event.preventDefault()
          event.currentTarget.classList.add('dragging')
        }}
        onDragLeave={(event) => event.currentTarget.classList.remove('dragging')}
        onDrop={(event) => {
          event.preventDefault()
          event.currentTarget.classList.remove('dragging')
          if (step === 'source') loadFile(event.dataTransfer.files?.[0])
        }}
      >
        <div className="share-head">
          <span className="doc-avatar"><ImageIcon size={17} /></span>
          <div className="share-title">
            <h2 className="serif" id="avatar-modal-title">
              {step === 'source' ? 'Upload profile photo' : 'Crop your photo'}
            </h2>
            <p>
              {step === 'source'
                ? 'Choose where your new photo should come from.'
                : 'Drag to position, zoom and rotate, then apply.'}
            </p>
          </div>
          <button type="button" className="icon-btn bare close-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {error && (
          <div className="upload-error" role="alert">
            <AlertCircle size={15} /> {formatError(error)}
          </div>
        )}

        {step === 'source' && (
          <div className="avatar-source">
            <div className="avatar-dropzone">
              <UploadCloud size={22} />
              <strong>Drag and drop an image here</strong>
              <span>JPG, PNG or WEBP · any size</span>
            </div>
            <div className="avatar-source-grid">
              <button type="button" className="btn btn-white" onClick={() => fileRef.current?.click()}>
                <FolderOpen size={14} /> Browse from device
              </button>
              <button type="button" className="btn btn-white" onClick={() => setCameraOpen(true)}>
                <Camera size={14} /> Take a photo
              </button>
              <button type="button" className="btn btn-white" disabled title="Coming soon">
                <ImageIcon size={14} /> Google Photos / Drive
                <span className="coming-soon">Coming soon</span>
              </button>
              <button type="button" className="btn btn-white" onClick={() => setUrlOpen((open) => !open)}>
                <Link2 size={14} /> Paste image URL
              </button>
            </div>
            {urlOpen && (
              <div className="avatar-url-row">
                <input
                  type="url"
                  value={url}
                  onChange={(event) => setUrl(event.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  aria-label="Image URL"
                  onKeyDown={(event) => event.key === 'Enter' && loadUrl()}
                />
                <button type="button" className="btn btn-primary btn-sm" onClick={loadUrl} disabled={busy}>
                  {busy ? <Loader2 size={13} className="spin" /> : 'Load'}
                </button>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(event) => loadFile(event.target.files?.[0])}
            />
          </div>
        )}

        {step === 'crop' && (
          <div className="avatar-crop">
            <div
              className={`crop-stage ${drag ? 'dragging' : ''}`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              onWheel={onWheel}
              onTouchStart={onTouchStart}
              onTouchMove={onTouchMove}
            >
              <img
                src={objectUrl}
                alt="Crop preview"
                draggable="false"
                style={{
                  width: `${size.width}px`,
                  height: `${size.height}px`,
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) rotate(${rotation}deg) scale(${zoom})`,
                }}
              />
              <div className="crop-grid" aria-hidden="true">
                <i /><i /><i /><i />
              </div>
              <div className="crop-frame" aria-hidden="true" />
            </div>

            <div className="crop-controls">
              <label className="crop-zoom">
                <ZoomIn size={14} />
                <input
                  type="range"
                  min="0.5"
                  max="3"
                  step="0.01"
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.target.value))}
                  aria-label="Zoom"
                />
              </label>
              <div className="crop-buttons">
                <button type="button" className="icon-btn bare" onClick={() => setRotation((r) => r - 90)} title="Rotate left" aria-label="Rotate left">
                  <RotateCcw size={14} />
                </button>
                <button type="button" className="icon-btn bare" onClick={() => setRotation((r) => r + 90)} title="Rotate right" aria-label="Rotate right">
                  <RotateCw size={14} />
                </button>
                <button type="button" className="btn btn-white btn-sm" onClick={reset}>
                  Reset
                </button>
              </div>
            </div>

            <div className="crop-preview-row">
              <canvas ref={previewRef} className="crop-preview" aria-label="Live avatar preview" />
              <span>Preview</span>
            </div>
          </div>
        )}

        <div className="share-foot">
          <span className="muted">
            {step === 'crop' ? 'The photo is saved when you click Save Changes.' : 'Choose any image to use as your profile photo.'}
          </span>
          <div className="category-form-actions">
            <button type="button" className="btn btn-white" onClick={onClose}>
              Cancel
            </button>
            {step === 'crop' && (
              <button type="button" className="btn btn-primary" onClick={apply}>
                Apply crop
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
