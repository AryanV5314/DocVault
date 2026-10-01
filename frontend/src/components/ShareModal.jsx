import { useMemo, useState } from 'react'
import { X, KeyRound, Link2, Copy, Image as ImageIcon, FileText } from 'lucide-react'
import { useUI } from '../ui'

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ123456789'

function makeCode() {
  let s = ''
  for (let i = 0; i < 10; i += 1) s += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]
  return s
}

export default function ShareModal({ doc, onClose }) {
  const { notify } = useUI()
  const [tab, setTab] = useState('code')
  const [code, setCode] = useState('K7XQ92MD4P')
  const [expires, setExpires] = useState('24 hours')
  const [views, setViews] = useState('5 views')
  const [access, setAccess] = useState('view')
  const [download, setDownload] = useState(false)
  const [password, setPassword] = useState(true)
  const [codes, setCodes] = useState([
    { code: 'H3NP58WTLA', meta: 'Opened 2 times · expires in 3 h' },
    { code: 'R9ZC41YQ7E', meta: 'Not used yet · expires in 6 days' },
  ])
  const [copied, setCopied] = useState(false)

  const docName = doc?.name || 'Passport — Aryan Vaishnani'
  const docMeta = doc?.meta || 'JPG · 3.1 MB · Identity'
  const isPdf = doc?.type === 'pdf'
  const prettyCode = useMemo(() => code.split('').join(' '), [code])

  async function copy() {
    try {
      await navigator.clipboard.writeText(code)
    } catch (e) {
      /* clipboard may be unavailable */
    }
    setCopied(true)
    notify('Access code copied')
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="modal-overlay" onMouseDown={onClose}>
      <div className="share-modal fade-up" onMouseDown={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="share-head">
          <span className="doc-avatar">{isPdf ? <FileText size={18} /> : <ImageIcon size={18} />}</span>
          <div className="share-title">
            <h2 className="serif">Share “{docName}”</h2>
            <p>{docMeta}</p>
          </div>
          <button className="icon-btn bare close-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        <div className="segmented share-tabs">
          <button className={tab === 'code' ? 'active' : ''} onClick={() => setTab('code')}>
            <KeyRound size={14} /> Access code
          </button>
          <button className={tab === 'link' ? 'active' : ''} onClick={() => setTab('link')}>
            <Link2 size={14} /> Restricted link
          </button>
        </div>

        {tab === 'code' ? (
          <>
            <div className="field-label">YOUR ACCESS CODE</div>
            <div className="code-box">
              <span className="code-value">{prettyCode}</span>
              <button className="btn btn-dark copy-btn" onClick={copy}>
                <Copy size={13} /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="code-meta-row">
              <span className="muted">10 characters · generated just now</span>
              <span className="status-active">Active</span>
            </div>
          </>
        ) : (
          <>
            <div className="field-label">RESTRICTED LINK</div>
            <div className="code-box link-box">
              <span className="code-value link-value">docvault.app/s/{code.slice(0, 5).toLowerCase()}</span>
              <button className="btn btn-dark copy-btn" onClick={copy}>
                <Copy size={13} /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="code-meta-row">
              <span className="muted">Only people with this link can request access</span>
              <span className="status-active">Active</span>
            </div>
          </>
        )}

        <div className="two-col">
          <label className="select-field">
            <span className="field-label">EXPIRES AFTER</span>
            <span className="select-wrap">
              <select value={expires} onChange={(e) => setExpires(e.target.value)}>
                <option>1 hour</option>
                <option>24 hours</option>
                <option>7 days</option>
                <option>30 days</option>
                <option>Never</option>
              </select>
            </span>
          </label>
          <label className="select-field">
            <span className="field-label">MAXIMUM VIEWS</span>
            <span className="select-wrap">
              <select value={views} onChange={(e) => setViews(e.target.value)}>
                <option>1 view</option>
                <option>5 views</option>
                <option>10 views</option>
                <option>No limit</option>
              </select>
            </span>
          </label>
        </div>

        <div className="access-card">
          <button className="radio-row" onClick={() => setAccess('view')}>
            <span className={`radio ${access === 'view' ? 'on' : ''}`} />
            <span className="radio-copy">
              <strong>View only</strong>
              <small>Recipient can read but not edit</small>
            </span>
          </button>
          <button className="radio-row" onClick={() => setAccess('edit')}>
            <span className={`radio ${access === 'edit' ? 'on' : ''}`} />
            <span className="radio-copy">
              <strong>Can edit</strong>
              <small>Recipient can annotate and replace the file</small>
            </span>
          </button>
          <div className="toggle-row">
            <span className="radio-copy">
              <strong>Allow download</strong>
              <small>Off — viewing happens in the browser only</small>
            </span>
            <button className={`switch ${download ? 'on' : ''}`} onClick={() => setDownload((v) => !v)} aria-label="Allow download" />
          </div>
          <div className="toggle-row">
            <span className="radio-copy">
              <strong>Require password</strong>
              <small>Recipient enters a password after the code</small>
            </span>
            <button className={`switch ${password ? 'on' : ''}`} onClick={() => setPassword((v) => !v)} aria-label="Require password" />
          </div>
        </div>

        <div className="active-codes">
          <div className="field-label">ACTIVE CODES FOR THIS FILE</div>
          {codes.map((c) => (
            <div className="active-code-row" key={c.code}>
              <span className="code-chip">{c.code}</span>
              <span className="active-code-meta">{c.meta}</span>
              <button
                className="revoke-link"
                onClick={() => {
                  setCodes((list) => list.filter((x) => x.code !== c.code))
                  notify('Code revoked')
                }}
              >
                Revoke
              </button>
            </div>
          ))}
          {codes.length === 0 && <p className="muted" style={{ padding: '16px 0' }}>No active codes for this file.</p>}
        </div>

        <div className="share-foot">
          <button className="btn btn-white" onClick={onClose}>
            Cancel
          </button>
          <button
            className="btn btn-primary"
            onClick={() => {
              const next = makeCode()
              setCode(next)
              setCodes((list) => [{ code: next, meta: 'Not used yet · expires in 24 hours' }, ...list])
              notify('New access code generated')
            }}
          >
            Generate new code
          </button>
        </div>
      </div>
    </div>
  )
}
