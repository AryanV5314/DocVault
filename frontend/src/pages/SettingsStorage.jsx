import { useNavigate } from 'react-router-dom'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'

const breakdown = [
  { label: 'Original documents', value: '2.0 GB', pct: 48 },
  { label: 'Previous versions', value: '1.9 GB', pct: 45 },
  { label: 'OCR text & previews', value: '320 MB', pct: 7 },
]

const preferences = [
  { title: 'Keep previous versions', body: 'Retain earlier versions when a document is replaced.', value: 'On' },
  { title: 'Automatically empty trash', body: 'Permanently remove trashed files after 30 days.', value: '30 days' },
]

export default function SettingsStorage() {
  const navigate = useNavigate()
  const { notify } = useUI()

  return (
    <SettingsLayout
      title="Storage & usage"
      subtitle="Your Free plan includes 10 GB of storage. See what is using space and manage older files."
      crumb="STORAGE"
    >
      <section className="panel settings-panel storage-summary">
        <div className="storage-total">
          <span className="eyebrow">TOTAL STORAGE USED</span>
          <div className="usage-value">4.2 <small>GB of 10 GB</small></div>
          <div className="progress"><span style={{ width: '42%' }} /></div>
          <div className="usage-foot">42% used · 5.8 GB available</div>
        </div>
        <div className="storage-facts">
          <div><strong>47</strong><span>Documents</span></div>
          <div><strong>1.9 GB</strong><span>File versions</span></div>
          <div><strong>320 MB</strong><span>OCR & previews</span></div>
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Storage breakdown</span>
          <button className="link-accent" onClick={() => navigate('/app/documents')}>View documents</button>
        </div>
        <div className="storage-breakdown">
          {breakdown.map((b) => (
            <div className="storage-bar-row" key={b.label}>
              <div className="storage-bar-head">
                <strong>{b.label}</strong>
                <span>{b.value}</span>
              </div>
              <div className="progress"><span style={{ width: `${b.pct}%` }} /></div>
            </div>
          ))}
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Storage preferences</span>
        </div>
        {preferences.map((p) => (
          <div className="settings-row" key={p.title}>
            <div>
              <strong>{p.title}</strong>
              <p>{p.body}</p>
            </div>
            <span className="pill gray">{p.value}</span>
          </div>
        ))}
        <div className="settings-action-bar">
          <button className="btn btn-white btn-sm" onClick={() => notify('Large files ready to review')}>Review large files</button>
          <button className="btn btn-white btn-sm" onClick={() => navigate('/app/trash')}>Manage trash</button>
        </div>
      </section>
    </SettingsLayout>
  )
}
