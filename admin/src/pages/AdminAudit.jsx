import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Download, RefreshCw, Search } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { adminApi } from '../lib/api'
import { formatCount, formatDateTime } from '../lib/format'
import { useUI } from '../ui'

const CATEGORIES = [
  { key: 'all', label: 'All events' },
  { key: 'auth', label: 'Sign-ins' },
  { key: 'admin', label: 'Admin actions' },
  { key: 'document', label: 'Documents' },
  { key: 'billing', label: 'Billing' },
  { key: 'other', label: 'Other' },
]

const TONES = { success: 'green', failed: 'red', denied: 'red', pending: 'amber' }

export default function AdminAudit() {
  const { notify } = useUI()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [outcome, setOutcome] = useState('')
  const [page, setPage] = useState(1)
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(
        await adminApi.getAudit({
          q: query || undefined,
          category,
          outcome: outcome || undefined,
          page,
          page_size: 25,
        }),
      )
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [query, category, outcome, page])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (search.trim() !== query) {
        setQuery(search.trim())
        setPage(1)
      }
    }, 300)
    return () => clearTimeout(timer)
  }, [search, query])

  async function exportReport() {
    setExporting(true)
    try {
      const { blob, filename } = await adminApi.exportAudit({
        q: query || undefined,
        category,
        outcome: outcome || undefined,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename || 'docvault-audit.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      notify('Audit report exported')
    } catch (err) {
      notify(err.message)
    } finally {
      setExporting(false)
    }
  }

  const counts = data?.counts ?? {}
  const items = data?.items ?? []
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.page_size ?? 25)))

  return (
    <AdminLayout
      title="Audit trail"
      subtitle="Append-only security, administrator and document activity read live from MySQL."
      actions={
        <>
          <button className="btn btn-white" onClick={exportReport} disabled={exporting}>
            <Download size={14} /> {exporting ? 'Exporting…' : 'Export report'}
          </button>
          <button className="btn btn-white" onClick={load} disabled={loading}>
            <RefreshCw size={14} /> {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </>
      }
    >
      {error && <div className="content-alert"><AlertCircle size={14} /> {error}</div>}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">EVENTS TODAY</div>
          <div className="stat-value">{formatCount(counts.all ?? 0)}</div>
          <div className="stat-foot">All services</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">ADMIN ACTIONS TODAY</div>
          <div className="stat-value">{formatCount(counts.admin ?? 0)}</div>
          <div className="stat-foot">Console activity</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">SIGN-IN EVENTS</div>
          <div className="stat-value">{formatCount(counts.auth ?? 0)}</div>
          <div className="stat-foot">Login audit today</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">FAILED / DENIED · 7 DAYS</div>
          <div className="stat-value">{formatCount(counts.alerts ?? 0)}</div>
          <div className="stat-foot amber-text">Needs review</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search actor, email or event…"
            />
          </label>
          <select className="admin-filter-select" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1) }}>
            {CATEGORIES.map((item) => <option key={item.key} value={item.key}>{item.label}</option>)}
          </select>
          <select className="admin-filter-select" value={outcome} onChange={(event) => { setOutcome(event.target.value); setPage(1) }}>
            <option value="">All outcomes</option>
            <option value="success">Success</option>
            <option value="failed">Failed</option>
            <option value="denied">Denied</option>
          </select>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-audit-cols">
            <span>TIMESTAMP</span>
            <span>ACTOR</span>
            <span>EVENT</span>
            <span>CATEGORY</span>
            <span>OUTCOME</span>
          </div>
          {items.map((event) => (
            <div className="admin-table-row admin-audit-cols" key={event.id}>
              <strong>{formatDateTime(event.occurred_at)}</strong>
              <span>
                {event.actor}
                {event.actor_email && <small className="access-email">{event.actor_email}</small>}
              </span>
              <span className="mono">{event.action}</span>
              <span>{event.category}</span>
              <span><span className={`pill ${TONES[event.outcome] ?? 'plain'}`}>{event.outcome}</span></span>
            </div>
          ))}
          {!items.length && !loading && <p className="admin-empty">No audit events match these filters.</p>}
          {!items.length && loading && <p className="admin-empty">Reading audit events…</p>}
        </div>
        <div className="admin-toolbar admin-pagination">
          <span>{formatCount(data?.total ?? 0)} events · page {page} of {totalPages}</span>
          <div>
            <button className="btn btn-white" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="btn btn-white" disabled={page >= totalPages || loading} onClick={() => setPage(page + 1)}>Next</button>
          </div>
        </div>
      </section>
    </AdminLayout>
  )
}
