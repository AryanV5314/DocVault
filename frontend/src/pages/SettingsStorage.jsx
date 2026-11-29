import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'
import { dashboardApi } from '../lib/authApi'
import { documentsApi } from '../lib/documentsApi'

const preferences = [
  { title: 'Keep previous versions', body: 'Retain earlier versions when a document is replaced.', value: 'On' },
  { title: 'Automatically empty trash', body: 'Permanently remove trashed files after 30 days.', value: '30 days' },
]

function usageSize(bytes) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`
  if (bytes >= 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return '0 KB'
}

export default function SettingsStorage() {
  const navigate = useNavigate()
  const { notify } = useUI()
  const [summary, setSummary] = useState(null)
  const [usage, setUsage] = useState(null)

  useEffect(() => {
    let active = true
    Promise.all([dashboardApi.summary(), documentsApi.storageUsage()])
      .then(([nextSummary, nextUsage]) => {
        if (!active) return
        setSummary(nextSummary)
        setUsage(nextUsage)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  const total = usage?.total_bytes || 0
  const limit = summary?.storage_limit_bytes || 0
  const percentRaw = limit > 0 ? (total / limit) * 100 : 0
  const percent = percentRaw > 0 ? Math.max(1.5, Math.min(100, percentRaw)) : 0
  const percentLabel = percentRaw > 0 && percentRaw < 1 ? percentRaw.toFixed(2) : Math.round(percentRaw)
  const available = Math.max(0, limit - total)

  const breakdown = [
    { label: 'Original documents', value: usage?.documents_bytes || 0 },
    { label: 'Previous versions', value: usage?.versions_bytes || 0 },
    { label: 'OCR text & previews', value: usage?.ocr_bytes || 0 },
  ]

  return (
    <SettingsLayout
      title="Storage & usage"
      subtitle={`Your ${summary?.plan_name || 'Free'} plan includes ${usageSize(limit)} of storage. See what is using space and manage older files.`}
      crumb="STORAGE"
    >
      <section className="panel settings-panel storage-summary">
        <div className="storage-total">
          <span className="eyebrow">TOTAL STORAGE USED</span>
          <div className="usage-value">
            {usage ? usageSize(total) : '—'} <small>of {summary ? usageSize(limit) : '—'}</small>
          </div>
          <div className="progress storage-progress"><span style={{ width: `${percent}%` }} /></div>
          <div className="usage-foot">
            {usage ? `${percentLabel}% used · ${usageSize(available)} available` : 'Loading storage…'}
          </div>
        </div>
        <div className="storage-facts">
          <div><strong>{usage ? usage.document_count : '—'}</strong><span>Documents</span></div>
          <div><strong>{usage ? usageSize(usage.versions_bytes) : '—'}</strong><span>File versions</span></div>
          <div><strong>{usage ? usageSize(usage.ocr_bytes) : '—'}</strong><span>OCR & previews</span></div>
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
                <span>{usage ? usageSize(b.value) : '—'}</span>
              </div>
              <div className="progress storage-progress">
                <span style={{ width: `${b.value > 0 ? Math.max(1.5, (b.value / total) * 100) : 0}%` }} />
              </div>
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
