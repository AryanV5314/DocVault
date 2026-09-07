import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { useUI } from '../ui'

const services = [
  { name: 'API gateway', cluster: 'api-prod · 3 pods', uptime: '99.99%', latency: '118 ms', status: 'Operational', tone: 'green' },
  { name: 'OCR workers', cluster: 'ocr-queue · 8 workers', uptime: '99.20%', latency: '3.8 s / page', status: 'Degraded', tone: 'amber' },
  { name: 'Object storage', cluster: 'primary bucket', uptime: '100.00%', latency: '61 ms', status: 'Operational', tone: 'green' },
]

const queues = [
  { name: 'OCR processing', jobs: '1,248 jobs', pct: 62 },
  { name: 'Document previews', jobs: '84 jobs', pct: 9 },
  { name: 'Email delivery', jobs: '12 jobs', pct: 3 },
  { name: 'Retention cleanup', jobs: '0 jobs', pct: 1 },
]

const incidents = [
  { name: 'OCR queue delay', meta: '18 Oct · 14 minutes' },
  { name: 'Search indexing lag', meta: '15 Oct · 6 minutes' },
  { name: 'Notification retry spike', meta: '12 Oct · 9 minutes' },
]

export default function AdminSystemHealth() {
  const { notify } = useUI()

  return (
    <AdminLayout
      title="System health"
      subtitle="Service availability, queue depth, latency and background jobs."
      actions={
        <>
          <button className="btn btn-white" onClick={() => notify('Health report exported')}>
            <Download size={14} /> Export report
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add service opened')}>
            <Plus size={14} /> Add new
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">API AVAILABILITY</div>
          <div className="stat-value">99.99%</div>
          <div className="stat-foot green-text">Within SLO</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">AVERAGE LATENCY</div>
          <div className="stat-value">118 ms</div>
          <div className="stat-foot"><span className="up">−12 ms</span> this week</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">OCR QUEUE DELAY</div>
          <div className="stat-value">42 s</div>
          <div className="stat-foot amber-text">Elevated</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">FAILED JOBS</div>
          <div className="stat-value">16</div>
          <div className="stat-foot">Of 42,819 today</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input placeholder="Search system health…" />
          </label>
          <button className="btn btn-white" onClick={() => notify('Filters opened')}>
            <SlidersHorizontal size={13} /> Filters
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add service opened')}>
            <Plus size={14} /> Add new
          </button>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-health-cols">
            <span>SERVICE</span>
            <span>CLUSTER</span>
            <span>AVAILABILITY</span>
            <span>LATENCY</span>
            <span>STATUS</span>
          </div>
          {services.map((s) => (
            <div className="admin-table-row admin-health-cols" key={s.name}>
              <strong>{s.name}</strong>
              <span>{s.cluster}</span>
              <span>{s.uptime}</span>
              <span>{s.latency}</span>
              <span><span className={`pill ${s.tone}`}>{s.status}</span></span>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-split">
        <section className="panel admin-bar-panel">
          <div className="panel-head">
            <span className="panel-title">Background queues</span>
          </div>
          <div className="admin-bars">
            {queues.map((q) => (
              <div className="admin-bar-row" key={q.name}>
                <div className="admin-bar-head">
                  <strong>{q.name}</strong>
                  <span>{q.jobs}</span>
                </div>
                <div className="progress"><span className="accent-fill" style={{ width: `${q.pct}%` }} /></div>
              </div>
            ))}
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Recent incidents</span>
          </div>
          {incidents.map((i) => (
            <div className="admin-list-row" key={i.name}>
              <span>{i.name}</span>
              <span className="pill green">{i.meta}</span>
            </div>
          ))}
        </section>
      </div>
    </AdminLayout>
  )
}
