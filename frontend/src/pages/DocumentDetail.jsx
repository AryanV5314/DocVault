import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Download,
  Trash2,
  FileText,
  Image as ImageIcon,
  ShieldCheck,
  LockKeyhole,
  CalendarClock,
  AlertCircle,
  Check,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { useUI } from '../ui'
import { documentsApi, formatFileSize } from '../lib/documentsApi'
import { formatDate } from '../lib/format'
import { useSession } from '../lib/session'

const reminderSchedule = [
  { kind: '14_day', days: 14, label: '14 days before', tone: 'amber' },
  { kind: '7_day', days: 7, label: '7 days before', tone: 'amber' },
  { kind: '1_day', days: 1, label: '1 day before', tone: 'red' },
]

function statusTone(status) {
  return status === 'expired' ? 'red' : status === 'expiring' ? 'amber' : 'green'
}

function statusLabel(doc) {
  if (doc.status === 'expired') return 'Expired'
  if (doc.status === 'expiring') return 'Expiring soon'
  return 'Valid'
}

function daysText(doc) {
  const days = doc.days_until_expiry
  if (days === null || days === undefined) return 'No expiry date'
  if (days < 0) return `Expired ${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} ago`
  if (days === 0) return 'Expires today'
  if (days === 1) return 'Expires tomorrow'
  return `Expires in ${days} days`
}

export default function DocumentDetail() {
  const { publicId } = useParams()
  const navigate = useNavigate()
  const { notify } = useUI()
  const { user } = useSession()
  const [doc, setDoc] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    documentsApi
      .get(publicId)
      .then((data) => {
        if (active) setDoc(data)
      })
      .catch((err) => {
        if (active) setError(err.status === 404 ? 'This document does not exist or is no longer in your vault.' : err.message || 'Could not load the document.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [publicId])

  async function remove() {
    if (!confirmDelete) {
      setConfirmDelete(true)
      return
    }
    setDeleting(true)
    try {
      await documentsApi.remove(doc.public_id)
      notify('Document moved to trash')
      navigate('/app/documents', { replace: true })
    } catch (err) {
      notify(err.message || 'Could not delete that document.')
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  const Icon = doc?.file_type === 'pdf' ? FileText : ImageIcon
  const isImage = doc && doc.mime_type?.startsWith('image/')

  return (
    <AppShell>
      <div className="crumbs detail-crumbs">
        <Link to="/app/documents">Documents</Link>
        <span className="sep">›</span>
        {doc?.category && (
          <>
            <Link to={`/app/documents/${doc.category.toLowerCase()}`}>{doc.category}</Link>
            <span className="sep">›</span>
          </>
        )}
        <span>{doc?.name || 'Document'}</span>
      </div>

      {loading && (
        <section className="panel detail-state">Loading document…</section>
      )}

      {!loading && error && (
        <section className="panel detail-state">
          <span className="detail-state-icon"><AlertCircle size={22} /></span>
          <h2>We could not open this document</h2>
          <p>{error}</p>
          <button className="btn btn-primary btn-sm" onClick={() => navigate('/app/documents')}>
            <ArrowLeft size={13} /> Back to documents
          </button>
        </section>
      )}

      {!loading && !error && doc && (
        <>
          <div className="detail-head">
            <div className="detail-title-row">
              <h1 className="page-title">{doc.name}</h1>
              <span className={`pill ${statusTone(doc.status)}`}>
                <span className="dot" style={{ background: 'currentColor' }} />
                {statusLabel(doc)}
              </span>
            </div>
            <div className="detail-actions">
              <button className="btn btn-white" onClick={() => window.open(documentsApi.downloadUrl(doc.public_id), '_blank', 'noopener')}>
                <Download size={14} /> Download
              </button>
              <button
                className={`btn btn-white danger-outline ${confirmDelete ? 'confirming' : ''}`}
                onClick={remove}
                disabled={deleting}
              >
                <Trash2 size={14} /> {deleting ? 'Moving…' : confirmDelete ? 'Confirm delete' : 'Delete'}
              </button>
            </div>
          </div>

          <div className="detail-grid">
            <section className="panel viewer">
              <div className="viewer-toolbar">
                <span className="viewer-file">
                  <Icon size={15} />
                  <strong>{doc.original_filename || doc.name}</strong>
                  <small>{formatFileSize(doc.file_size_bytes)} · {(doc.file_type || 'file').toUpperCase()}</small>
                </span>
                <span className="viewer-secure">
                  <LockKeyhole size={12} /> AES-256 encrypted
                </span>
              </div>

              <div className="doc-viewer-body">
                {isImage ? (
                  <img
                    className="doc-preview-img"
                    src={documentsApi.downloadUrl(doc.public_id)}
                    alt={doc.name}
                  />
                ) : (
                  <div className="doc-preview-fallback">
                    <span className="doc-preview-icon"><FileText size={44} strokeWidth={1.2} /></span>
                    <strong>{doc.name}</strong>
                    <p>
                      {doc.file_type === 'pdf'
                        ? 'This PDF is encrypted at rest. Download it to open the original in your PDF viewer.'
                        : 'Download the original file to open it.'}
                    </p>
                    <button className="btn btn-white btn-sm" onClick={() => window.open(documentsApi.downloadUrl(doc.public_id), '_blank', 'noopener')}>
                      <Download size={13} /> Download original
                    </button>
                  </div>
                )}
              </div>
            </section>

            <aside className="detail-side">
              <section className="panel detail-panel">
                <div className="panel-head">
                  <span className="panel-title">Document details</span>
                </div>
                <dl className="detail-list">
                  <div>
                    <dt>Category</dt>
                    <dd>{doc.category || 'Uncategorised'}</dd>
                  </div>
                  <div>
                    <dt>Status</dt>
                    <dd>
                      <span className={`pill ${statusTone(doc.status)}`}>
                        <span className="dot" style={{ background: 'currentColor' }} />
                        {statusLabel(doc)}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Issue date</dt>
                    <dd>{doc.issue_date ? formatDate(`${doc.issue_date}T00:00:00`) : 'Not set'}</dd>
                  </div>
                  <div>
                    <dt>Expiry date</dt>
                    <dd>
                      {doc.expiry_date ? formatDate(`${doc.expiry_date}T00:00:00`) : 'No expiry'}
                      <small>{daysText(doc)}</small>
                    </dd>
                  </div>
                  <div>
                    <dt>Uploaded</dt>
                    <dd>{formatDate(doc.created_at)}</dd>
                  </div>
                  <div>
                    <dt>File</dt>
                    <dd>
                      {formatFileSize(doc.file_size_bytes)}
                      <small>{(doc.file_type || '').toUpperCase()} · SHA-256 {doc.checksum_sha256 ? `${doc.checksum_sha256.slice(0, 12)}…` : 'not recorded'}</small>
                    </dd>
                  </div>
                  {doc.description && (
                    <div>
                      <dt>Notes</dt>
                      <dd className="detail-notes">{doc.description}</dd>
                    </div>
                  )}
                </dl>
              </section>

              <section className="panel detail-panel">
                <div className="panel-head">
                  <span className="panel-title">Expiry reminders</span>
                  <span className="settings-hint">Email</span>
                </div>
                {doc.expiry_date ? (
                  <>
                    <p className="detail-panel-sub">
                      Reminders for <strong>{doc.name}</strong> go to {user?.email || 'your account email'} at 14, 7 and 1 day before expiry.
                    </p>
                    <div className="reminder-schedule">
                      {reminderSchedule.map((item) => {
                        const sent = (doc.reminders_sent || []).includes(item.kind)
                        return (
                          <div className="reminder-row" key={item.kind}>
                            <span className={`reminder-dot ${item.tone}`} />
                            <div>
                              <strong>{item.label}</strong>
                              <small>{sent ? 'Sent' : 'Scheduled'}</small>
                            </div>
                            {sent ? <Check size={13} className="reminder-sent" /> : <CalendarClock size={13} className="reminder-pending" />}
                          </div>
                        )
                      })}
                    </div>
                  </>
                ) : (
                  <p className="detail-panel-sub">Add an expiry date to start reminders at 14, 7 and 1 day before it lapses.</p>
                )}
              </section>

              <div className="detail-secure-note">
                <ShieldCheck size={15} />
                <span>Stored as ciphertext in a private per-user S3 folder. Only you can download it.</span>
              </div>
            </aside>
          </div>
        </>
      )}
    </AppShell>
  )
}
