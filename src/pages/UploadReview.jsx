import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  X,
  Minus,
  Plus,
  RotateCw,
  Maximize2,
  Image as ImageIcon,
  FileText,
  Check,
  ScanText,
  ChevronDown,
  PlusCircle,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useUI } from '../ui'

const queue = [
  { name: 'Aadhaar Card.jpg', meta: '1.4 MB · REVIEWING', type: 'jpg', status: 'reviewing' },
  { name: 'PAN Card.pdf', meta: 'READING TEXT · 64%', type: 'pdf', status: 'reading' },
  { name: 'Bank Statement — Oct.pdf', meta: '1.1 MB · QUEUED', type: 'pdf', status: 'queued' },
  { name: 'Rent receipt.png', meta: '640 KB · READY TO FILE', type: 'img', status: 'ready' },
]

const reviewFields = [
  { n: 1, label: 'HOLDER NAME', value: 'Aryan Vaishnani', conf: '99%', tone: 'green' },
  { n: 2, label: 'ID NUMBER', value: 'XXXX XXXX 4821', conf: '97%', tone: 'green', hint: 'Masked in the list view. The full number stays encrypted.' },
  { n: 3, label: 'DATE OF BIRTH', value: '03 / 11 / 1999', conf: '82% · check', tone: 'amber', note: 'Low confidence. Compare with the highlighted area.' },
  { n: 4, label: 'ADDRESS', value: 'Ahmedabad, Gujarat 380015', conf: '94%', tone: 'green' },
]

export default function UploadReview() {
  const navigate = useNavigate()
  const { notify } = useUI()
  const [selected, setSelected] = useState(0)
  const [detected, setDetected] = useState(true)
  const [zoom, setZoom] = useState(100)
  const [renewal, setRenewal] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef(null)

  return (
    <div className="upload-page">
      <header className="upload-header">
        <Link to="/app/dashboard" className="upload-logo">
          <Logo />
        </Link>
        <div className="upload-crumb">
          <span>Upload</span>
          <span className="sep">/</span>
          <strong>Aadhaar Card.jpg</strong>
        </div>

        <div className="upload-steps">
          <span className="step-done">
            <span className="step-circle done"><Check size={11} /></span> Upload
          </span>
          <span className="step-line" />
          <span className="step-current">
            <span className="step-circle current">2</span> Review
          </span>
          <span className="step-line" />
          <span className="step-todo">
            <span className="step-circle">3</span> File
          </span>
        </div>

        <button className="icon-btn close-upload" onClick={() => navigate('/app/dashboard')} aria-label="Close">
          <X size={17} />
        </button>
      </header>

      <div className="upload-body">
        <aside className="upload-queue">
          <div className="eyebrow">UPLOAD QUEUE · 4 FILES</div>
          <div className="queue-list">
            {queue.map((file, i) => {
              const Icon = file.type === 'pdf' ? FileText : ImageIcon
              return (
                <button
                  key={file.name}
                  className={`queue-card ${selected === i ? 'selected' : ''}`}
                  onClick={() => setSelected(i)}
                >
                  <span className="queue-icon">
                    <Icon size={16} />
                  </span>
                  <span className="queue-copy">
                    <strong>{file.name}</strong>
                    <small>{file.meta}</small>
                    {file.status === 'reading' && (
                      <span className="queue-progress">
                        <span style={{ width: '64%' }} />
                      </span>
                    )}
                  </span>
                </button>
              )
            })}
          </div>

          <button className="add-files" onClick={() => fileRef.current?.click()}>
            <Plus size={14} /> Add more files
          </button>
          <input
            type="file"
            multiple
            ref={fileRef}
            hidden
            onChange={() => notify('Files added to the queue')}
          />
        </aside>

        <section
          className={`preview-pane ${dragOver ? 'dragover' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            notify('Files added to the queue')
          }}
        >
          <div className="preview-toolbar">
            <div className="zoom-controls">
              <button className="icon-btn bare" onClick={() => setZoom((z) => Math.max(40, z - 10))}>
                <Minus size={14} />
              </button>
              <span>{zoom}%</span>
              <button className="icon-btn bare" onClick={() => setZoom((z) => Math.min(200, z + 10))}>
                <Plus size={14} />
              </button>
              <span className="toolbar-divider" />
              <button className="icon-btn bare" onClick={() => notify('Preview rotated')}>
                <RotateCw size={14} />
              </button>
              <button className="icon-btn bare" onClick={() => notify('Fit to screen')}>
                <Maximize2 size={14} />
              </button>
            </div>
            <label className="detected-toggle">
              Show detected fields
              <button
                type="button"
                className={`switch ${detected ? 'on' : ''}`}
                onClick={() => setDetected((v) => !v)}
                aria-label="Show detected fields"
              />
            </label>
          </div>

          <div className="preview-canvas scroll-thin">
            <div className="canvas-inner" style={{ transform: `scale(${zoom / 100})` }}>
              <span className="found-stamp">5 FIELDS FOUND</span>

              <div className="id-doc">
                <div className="id-doc-title serif">IDENTITY CARD</div>
                <div className="id-doc-sub">RESIDENT IDENTIFICATION · SAMPLE</div>

                <div className="id-photo" />

                <div className={`detect-box name ${detected ? '' : 'hidden'}`}>
                  {detected && <span className="detect-label">1 Name</span>}
                  <span className="id-value">ARYAN VAISHNANI</span>
                </div>

                <div className="id-lines">
                  <span className="thumb-line w70" />
                  <span className="thumb-line w55" />
                </div>

                <div className={`detect-box dob ${detected ? '' : 'hidden'}`}>
                  {detected && <span className="detect-label amber">3 DOB</span>}
                  <span className="id-value">03/11/1999</span>
                </div>

                <div className={`detect-box number ${detected ? '' : 'hidden'}`}>
                  {detected && <span className="detect-label">2 Number</span>}
                  <span className="id-value">XXXX XXXX 4821</span>
                </div>

                <div className={`detect-box address ${detected ? '' : 'hidden'}`}>
                  {detected && <span className="detect-label">4 Address</span>}
                  <span className="id-value">Ahmedabad, Gujarat 380015</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <aside className="review-pane">
          <div className="review-scroll scroll-thin">
            <h1 className="serif">Review extracted data</h1>
            <p className="review-sub">4 of 5 fields read with high confidence. Check the highlighted date.</p>

            <div className="review-type">
              <span className="field-label">DOCUMENT TYPE</span>
              <span className="confidence">99%</span>
            </div>
            <button className="review-select">
              Aadhaar Card <ChevronDown size={15} />
            </button>

            <div className="review-fields">
              {reviewFields.map((f) => (
                <div className="review-field" key={f.label}>
                  <div className="review-field-head">
                    <span className="field-num">{f.n}</span>
                    <span className="field-label">{f.label}</span>
                    <span className={`confidence ${f.tone}`}>{f.conf}</span>
                  </div>
                  <input
                    className={`review-input ${f.tone === 'amber' ? 'warn' : ''}`}
                    defaultValue={f.value}
                  />
                  {f.hint && <p className="field-hint">{f.hint}</p>}
                  {f.note && <p className="field-hint amber">{f.note}</p>}
                </div>
              ))}
            </div>

            <div className="review-block">
              <span className="field-label">CATEGORY AND TAGS</span>
              <div className="review-tags">
                <span className="tag dark">Identity</span>
                <span className="tag">Govt ID</span>
                <span className="tag">Original</span>
                <button className="add-tag">+ Add tag</button>
              </div>
            </div>

            <div className="review-block">
              <span className="field-label">RENEWAL REMINDERS</span>
              <div className="renewal-row">
                <span>Off · no expiry date found</span>
                <button
                  className={`switch ${renewal ? 'on' : ''}`}
                  onClick={() => setRenewal((v) => !v)}
                  aria-label="Renewal reminders"
                />
              </div>
              <p className="field-hint">Turn on and add a date if this document should be renewed.</p>
            </div>
          </div>

          <div className="review-foot">
            <button className="btn btn-white" onClick={() => notify('OCR re-run started')}>
              <ScanText size={14} /> Re-run OCR
            </button>
            <button
              className="btn btn-primary confirm-file"
              onClick={() => {
                notify('Aadhaar Card confirmed and filed')
                navigate('/app/documents')
              }}
            >
              <Check size={14} /> Confirm and file
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
