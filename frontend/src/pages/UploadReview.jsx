import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  X,
  Check,
  UploadCloud,
  FileText,
  ShieldCheck,
  LockKeyhole,
  CalendarClock,
  ArrowRight,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useUI } from '../ui'
import { formatDate } from '../lib/format'
import {
  documentsApi,
  formatFileSize,
  UPLOAD_ACCEPT,
  UPLOAD_MAX_BYTES,
  UPLOAD_TYPES,
} from '../lib/documentsApi'

const emptyFields = {
  name: '',
  category: '',
  issueDate: '',
  expiryDate: '',
  description: '',
}

function daysUntil(value) {
  const target = new Date(`${value}T00:00:00`)
  if (Number.isNaN(target.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target - today) / 86_400_000)
}

export default function UploadReview() {
  const navigate = useNavigate()
  const { notify } = useUI()
  const fileRef = useRef(null)
  const [file, setFile] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const [fields, setFields] = useState(emptyFields)
  const [categories, setCategories] = useState([])
  const [dragOver, setDragOver] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  useEffect(() => {
    documentsApi
      .categories()
      .then((rows) => setCategories(Array.isArray(rows) ? rows : []))
      .catch(() => setCategories([]))
  }, [])

  useEffect(
    () => () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    },
    [previewUrl],
  )

  const step = result ? 3 : file ? 2 : 1
  const expiryDays = fields.expiryDate ? daysUntil(fields.expiryDate) : null

  function chooseFile(next) {
    if (!next) return
    setError('')
    if (!UPLOAD_TYPES.includes(next.type)) {
      setError('Choose a PDF, JPG, PNG or WebP file.')
      return
    }
    if (next.size > UPLOAD_MAX_BYTES) {
      setError(`That file is ${formatFileSize(next.size)}. The limit is 25 MB.`)
      if (fileRef.current) fileRef.current.value = ''
      return
    }
    if (next.size === 0) {
      setError('That file is empty.')
      return
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(next.type.startsWith('image/') ? URL.createObjectURL(next) : '')
    if (fileRef.current) fileRef.current.value = ''
    setFile(next)
    setResult(null)
    setProgress(0)
    setFields((current) => ({
      ...current,
      name: current.name || next.name.replace(/\.[^.]+$/, '').slice(0, 120),
    }))
  }

  function clearFile() {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl('')
    setFile(null)
    setProgress(0)
    if (fileRef.current) fileRef.current.value = ''
  }

  const set = (key) => (e) => setFields((current) => ({ ...current, [key]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!file) {
      setError('Choose a document to upload first.')
      return
    }
    if (!fields.name.trim()) {
      setError('Give this document a name so you can find it later.')
      return
    }
    if (!fields.expiryDate) {
      setError('An expiry date is required so DocVault can alert you before this document lapses.')
      return
    }
    if (fields.issueDate && fields.issueDate > fields.expiryDate) {
      setError('The issue date cannot be after the expiry date.')
      return
    }

    const body = new FormData()
    body.append('file', file)
    body.append('name', fields.name.trim())
    if (fields.category) body.append('category', fields.category)
    if (fields.issueDate) body.append('issue_date', fields.issueDate)
    body.append('expiry_date', fields.expiryDate)
    if (fields.description.trim()) body.append('description', fields.description.trim())

    setUploading(true)
    setProgress(0)
    try {
      const document = await documentsApi.upload(body, setProgress)
      setResult(document)
      notify('Document uploaded and filed')
    } catch (err) {
      setError(err.message || 'The upload failed. Please try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="upload-page">
      <header className="upload-header">
        <Link to="/app/dashboard" className="upload-logo">
          <Logo />
        </Link>
        <div className="upload-crumb">
          <span>Upload</span>
          <span className="sep">/</span>
          <strong>{result ? result.name : file ? file.name : 'New document'}</strong>
        </div>

        <div className="upload-steps">
          <span className={step > 1 ? 'step-done' : 'step-current'}>
            <span className={`step-circle ${step > 1 ? 'done' : 'current'}`}>
              {step > 1 ? <Check size={11} /> : 1}
            </span>
            Upload
          </span>
          <span className="step-line" />
          <span className={step === 2 ? 'step-current' : step > 2 ? 'step-done' : 'step-todo'}>
            <span className={`step-circle ${step === 2 ? 'current' : step > 2 ? 'done' : ''}`}>
              {step > 2 ? <Check size={11} /> : 2}
            </span>
            Details
          </span>
          <span className="step-line" />
          <span className={step === 3 ? 'step-current' : 'step-todo'}>
            <span className={`step-circle ${step === 3 ? 'done' : ''}`}>
              {step === 3 ? <Check size={11} /> : 3}
            </span>
            Filed
          </span>
        </div>

        <button
          className="icon-btn close-upload"
          onClick={() => navigate('/app/dashboard')}
          aria-label="Close upload"
        >
          <X size={17} />
        </button>
      </header>

      {result ? (
        <div className="upload-success">
          <div className="success-card">
            <span className="success-mark">
              <Check size={30} />
            </span>
            <span className="eyebrow">FILED · AES-256 ENCRYPTED</span>
            <h1 className="serif">Your document is safe.</h1>
            <p>
              {result.name} is encrypted and stored in your private vault. DocVault will track its
              expiry and remind you before it lapses.
            </p>

            <dl className="success-meta">
              <div>
                <dt>Category</dt>
                <dd>{result.category || 'Uncategorised'}</dd>
              </div>
              <div>
                <dt>Expires</dt>
                <dd>{formatDate(`${result.expiry_date}T00:00:00`)}</dd>
              </div>
              <div>
                <dt>File</dt>
                <dd>{formatFileSize(result.file_size_bytes)}</dd>
              </div>
            </dl>

            <div className="success-actions">
              <button className="btn btn-primary" onClick={() => navigate('/app/dashboard')}>
                Go to dashboard <ArrowRight size={14} />
              </button>
              <button
                className="btn btn-white"
                onClick={() => {
                  setResult(null)
                  clearFile()
                  setFields(emptyFields)
                }}
              >
                Upload another
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="upload-body upload-body-real">
          <section className="upload-left">
            <div
              className={`upload-drop ${dragOver ? 'dragover' : ''} ${file ? 'has-file' : ''}`}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragOver(false)
                chooseFile(e.dataTransfer.files?.[0])
              }}
              onClick={() => !file && fileRef.current?.click()}
              role={file ? undefined : 'button'}
              tabIndex={file ? -1 : 0}
              onKeyDown={(e) => {
                if (!file && (e.key === 'Enter' || e.key === ' ')) fileRef.current?.click()
              }}
            >
              <input
                ref={fileRef}
                type="file"
                accept={UPLOAD_ACCEPT}
                hidden
                onChange={(e) => chooseFile(e.target.files?.[0])}
              />

              {file ? (
                <div className="file-picked">
                  {previewUrl ? (
                    <img className="file-preview" src={previewUrl} alt="" />
                  ) : (
                    <span className="file-preview file-preview-doc">
                      <FileText size={44} strokeWidth={1.3} />
                      <small>{file.type === 'application/pdf' ? 'PDF' : 'FILE'}</small>
                    </span>
                  )}
                  <div className="file-picked-copy">
                    <span className="eyebrow">READY TO UPLOAD</span>
                    <strong>{file.name}</strong>
                    <span className="file-picked-meta">
                      {formatFileSize(file.size)} · {file.type.split('/')[1]?.toUpperCase() || 'FILE'}
                    </span>
                    <div className="file-picked-actions">
                      <button
                        type="button"
                        className="btn btn-white btn-sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          fileRef.current?.click()
                        }}
                      >
                        Replace file
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={(e) => {
                          e.stopPropagation()
                          clearFile()
                        }}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="upload-drop-empty">
                  <span className="upload-drop-icon">
                    <UploadCloud size={26} strokeWidth={1.6} />
                  </span>
                  <h2>Drop your document here</h2>
                  <p>or <span className="upload-drop-link">browse files</span> from your device</p>
                  <small>PDF, JPG, PNG or WebP · up to 25 MB</small>
                </div>
              )}
            </div>

            <div className="security-strip">
              <span className="security-item">
                <ShieldCheck size={15} /> AES-256 encrypted before upload
              </span>
              <span className="security-item">
                <LockKeyhole size={15} /> Private folder · only you can open it
              </span>
            </div>

            {file && (
              <div className="upload-note">
                <h3>What happens when you file this?</h3>
                <ol>
                  <li>The file is encrypted on the server with your personal key.</li>
                  <li>Only the encrypted copy is written to your S3 folder.</li>
                  <li>The expiry date you set starts the reminder schedule.</li>
                </ol>
              </div>
            )}
          </section>

          <form className="upload-details" onSubmit={submit}>
            <div className="upload-details-scroll">
              <span className="eyebrow">DOCUMENT DETAILS</span>
              <h1 className="serif">Tell us about this document</h1>
              <p className="upload-sub">
                A clear name and an expiry date keep your vault searchable and your reminders accurate.
              </p>

              {error && (
                <div className="upload-error" role="alert">
                  <AlertCircle size={15} /> {error}
                </div>
              )}

              <label className="field upload-field">
                <span>
                  Document name <em>*</em>
                </span>
                <input
                  value={fields.name}
                  onChange={set('name')}
                  placeholder="e.g. GST registration certificate"
                  maxLength={200}
                  autoComplete="off"
                />
              </label>

              <label className="field upload-field">
                <span>Category</span>
                <select value={fields.category} onChange={set('category')}>
                  <option value="">Choose a category</option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="upload-field-row">
                <label className="field upload-field">
                  <span>Issue date</span>
                  <input type="date" value={fields.issueDate} onChange={set('issueDate')} />
                  <small>Optional · printed on the document</small>
                </label>

                <label className="field upload-field">
                  <span>
                    Expiry date <em>*</em>
                  </span>
                  <input
                    type="date"
                    value={fields.expiryDate}
                    onChange={set('expiryDate')}
                    required
                  />
                  <small>Required for expiry alerts</small>
                </label>
              </div>

              {fields.expiryDate && (
                <div className={`expiry-hint ${expiryDays !== null && expiryDays < 0 ? 'past' : ''}`}>
                  <CalendarClock size={15} />
                  <span>
                    {expiryDays === null
                      ? 'We will alert you before this date.'
                      : expiryDays < 0
                        ? `This date has already passed (${Math.abs(expiryDays)} days ago). You can still file the document.`
                        : expiryDays === 0
                          ? 'Expires today. You will see it in the expiry tracker immediately.'
                          : `Expires in ${expiryDays} day${expiryDays === 1 ? '' : 's'} · reminders start 30 days before.`}
                  </span>
                </div>
              )}

              <label className="field upload-field">
                <span>Notes</span>
                <textarea
                  value={fields.description}
                  onChange={set('description')}
                  rows={3}
                  maxLength={2000}
                  placeholder="Anything future-you should know: renewal portal, fee, reference number…"
                />
              </label>
            </div>

            <div className="upload-details-foot">
              {uploading ? (
                <div className="upload-progress">
                  <div className="upload-progress-head">
                    <span>
                      <Loader2 size={14} className="spin" /> Encrypting and uploading… {progress}%
                    </span>
                    <span className="mono">{progress < 90 ? 'AES-256' : 'FINALISING'}</span>
                  </div>
                  <div className="upload-progress-bar">
                    <span style={{ width: `${Math.max(4, progress)}%` }} />
                  </div>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-white"
                    onClick={() => navigate('/app/dashboard')}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary upload-submit" disabled={!file}>
                    <LockKeyhole size={14} /> Encrypt &amp; file document
                  </button>
                </>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
