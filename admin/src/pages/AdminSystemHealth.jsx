import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, RefreshCw, Search } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { adminApi } from '../lib/api'
import { formatCount, formatDateTime } from '../lib/format'

const TONES = {
  operational: 'green',
  degraded: 'amber',
  down: 'red',
  maintenance: 'amber',
}

function statusLabel(status) {
  return (status || 'unknown').replace(/^./, (char) => char.toUpperCase())
}

export default function AdminSystemHealth() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await adminApi.getSystemHealth())
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const services = (data?.services ?? []).filter((service) =>
    [service.name, service.key]
      .filter(Boolean)
      .some((value) => value.toLowerCase().includes(search.trim().toLowerCase())),
  )

  return (
    <AdminLayout
      title="System Health"
      subtitle="Live service availability, queue depth, latency and background job status."
      actions={
        <button className="btn btn-white" onClick={load} disabled={loading}>
          <RefreshCw size={14} /> {loading ? 'Refreshing…' : 'Refresh'}
        </button>
      }
    >
      {error && <div className="content-alert"><AlertCircle size={14} /> {error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">SERVICE AVAILABILITY</div>
          <div className="stat-value">{data?.availability != null ? `${data.availability}%` : '—'}</div>
          <div className="stat-foot">Across registered probes</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">AVERAGE LATENCY</div>
          <div className="stat-value">{data?.average_latency_ms != null ? `${data.average_latency_ms} ms` : '—'}</div>
          <div className="stat-foot">Latest probe results</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">QUEUED JOBS</div>
          <div className="stat-value">{formatCount(data?.queued_jobs ?? 0)}</div>
          <div className="stat-foot">Background processing</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">FAILED JOBS</div>
          <div className="stat-value">{formatCount(data?.failed_jobs ?? 0)}</div>
          <div className="stat-foot">{data?.failed_jobs ? 'Needs attention' : 'No failures recorded'}</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search services…" />
          </label>
          <span className="admin-session">
            LAST CHECK {data?.checked_at ? formatDateTime(data.checked_at) : '—'}
          </span>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-health-cols">
            <span>SERVICE</span>
            <span>KEY</span>
            <span>AVAILABILITY</span>
            <span>LATENCY</span>
            <span>STATUS</span>
          </div>
          {services.map((service) => (
            <div className="admin-table-row admin-health-cols" key={service.key}>
              <strong>{service.name}</strong>
              <span className="mono">{service.key}</span>
              <span>{service.uptime_percent != null ? `${service.uptime_percent}%` : '—'}</span>
              <span>{service.latency_ms != null ? `${service.latency_ms} ms` : '—'}</span>
              <span><span className={`pill ${TONES[service.status] ?? 'gray'}`}>{statusLabel(service.status)}</span></span>
            </div>
          ))}
          {!services.length && !loading && <p className="admin-empty">No services match this search.</p>}
          {!services.length && loading && <p className="admin-empty">Reading service health…</p>}
        </div>
      </section>

      <section className="panel admin-bar-panel">
        <div className="panel-head"><span className="panel-title">Background queues</span></div>
        <div className="admin-bars">
          {(data?.queues ?? []).map((queue) => (
            <div className="admin-bar-row" key={queue.key}>
              <div className="admin-bar-head">
                <strong>{queue.name}</strong>
                <span>{formatCount(queue.queued)} queued · {formatCount(queue.failed)} failed</span>
              </div>
              <div className="progress"><span className="accent-fill" style={{ width: `${Math.min(100, queue.utilization)}%` }} /></div>
            </div>
          ))}
          {!(data?.queues ?? []).length && <p className="admin-empty">No background queues are reporting yet.</p>}
        </div>
      </section>
    </AdminLayout>
  )
}
