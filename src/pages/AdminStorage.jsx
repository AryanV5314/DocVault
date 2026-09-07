import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { useUI } from '../ui'

const classes = [
  { name: 'Standard documents', usage: '31.2 TB / 36 TB', pct: 86 },
  { name: 'OCR derivatives', usage: '10.4 TB / 14 TB', pct: 74 },
  { name: 'Archive & backups', usage: '6.2 TB / 10 TB', pct: 62 },
]

const health = [
  { label: 'Encryption at rest', value: 'Enabled' },
  { label: 'Lifecycle policies', value: 'Synced' },
  { label: 'Cross-region backup', value: 'Complete' },
  { label: 'Multipart uploads', value: '18 stale' },
]

export default function AdminStorage() {
  const { notify } = useUI()

  return (
    <AdminLayout
      title="Storage management"
      subtitle="Monitor object storage, quotas, retention and document growth."
      actions={
        <>
          <button className="btn btn-white" onClick={() => notify('Storage report exported')}>
            <Download size={14} /> Export report
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add storage opened')}>
            <Plus size={14} /> Add new
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">PROVISIONED CAPACITY</div>
          <div className="stat-value">60 TB</div>
          <div className="stat-foot">Across 3 classes</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">STORAGE USED</div>
          <div className="stat-value">47.8 TB</div>
          <div className="stat-foot">79.7% capacity</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">DOCUMENTS STORED</div>
          <div className="stat-value">1.42M</div>
          <div className="stat-foot">48.1k this month</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PENDING CLEANUP</div>
          <div className="stat-value">2,184</div>
          <div className="stat-foot">Expired or deleted</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input placeholder="Search storage management…" />
          </label>
          <button className="btn btn-white" onClick={() => notify('Filters opened')}>
            <SlidersHorizontal size={13} /> Filters
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add storage opened')}>
            <Plus size={14} /> Add new
          </button>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-storage-cols">
            <span>STORAGE CLASS</span>
            <span>USAGE</span>
            <span>CAPACITY</span>
          </div>
          {classes.map((c) => (
            <div className="admin-table-row admin-storage-cols" key={c.name}>
              <strong>{c.name}</strong>
              <span>{c.usage}</span>
              <span>{c.pct}%</span>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-split">
        <section className="panel admin-bar-panel">
          <div className="panel-head">
            <span className="panel-title">Capacity by storage class</span>
          </div>
          <div className="admin-bars">
            {classes.map((c) => (
              <div className="admin-bar-row" key={c.name}>
                <div className="admin-bar-head">
                  <strong>{c.name}</strong>
                  <span>{c.usage}</span>
                </div>
                <div className="progress"><span className="accent-fill" style={{ width: `${c.pct}%` }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Storage health</span>
          </div>
          {health.map((h) => (
            <div className="admin-list-row" key={h.label}>
              <span>{h.label}</span>
              <span className="pill green">{h.value}</span>
            </div>
          ))}
        </section>
      </div>
    </AdminLayout>
  )
}
