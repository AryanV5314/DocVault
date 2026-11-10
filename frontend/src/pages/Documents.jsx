import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  List,
  ChevronDown,
  Download,
  Trash2,
  X,
  Check,
  Image as ImageIcon,
  FileText,
  MoreVertical,
  Eye,
  Search,
  Upload,
  ShieldCheck,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { useUI } from '../ui'
import { dashboardApi } from '../lib/authApi'
import { documentsApi, formatFileSize } from '../lib/documentsApi'
import { formatDate } from '../lib/format'

const statusOptions = [
  { key: 'all', label: 'All' },
  { key: 'valid', label: 'Valid' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'expired', label: 'Expired' },
]

const categorySlugs = {
  identity: 'Identity',
  education: 'Education',
  finance: 'Finance',
  property: 'Property',
  medical: 'Medical',
  vehicle: 'Vehicle',
}

function docIcon(doc) {
  return doc.file_type === 'pdf' ? FileText : ImageIcon
}

function statusTone(status) {
  return status === 'expired' ? 'red' : status === 'expiring' ? 'amber' : 'green'
}

function statusLabel(status) {
  return status === 'expired' ? 'Expired' : status === 'expiring' ? 'Expiring' : 'Valid'
}

function daysLabel(doc) {
  if (doc.days_until_expiry === null || doc.days_until_expiry === undefined) return 'No expiry'
  if (doc.days_until_expiry < 0) return `${Math.abs(doc.days_until_expiry)}d overdue`
  if (doc.days_until_expiry === 0) return 'Expires today'
  return `in ${doc.days_until_expiry} days`
}

export default function Documents({ category }) {
  const navigate = useNavigate()
  const { notify } = useUI()
  const [docs, setDocs] = useState([])
  const [total, setTotal] = useState(0)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState([])
  const [openMenu, setOpenMenu] = useState(null)
  const [view, setView] = useState('list')
  const [filter, setFilter] = useState('all')
  const [activeCategory, setActiveCategory] = useState(category ? category.toLowerCase() : 'all')
  const [sort, setSort] = useState('recent')
  const [query, setQuery] = useState('')
  const [search, setSearch] = useState('')
  const [categories, setCategories] = useState([])
  const [busy, setBusy] = useState(false)
  const menuRef = useRef(null)

  useEffect(() => {
    setActiveCategory(category ? category.toLowerCase() : 'all')
  }, [category])

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 300)
    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    function onDoc(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpenMenu(null)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => {
    documentsApi
      .categories()
      .then((rows) => setCategories(Array.isArray(rows) ? rows : []))
      .catch(() => setCategories([]))
    dashboardApi
      .summary()
      .then(setSummary)
      .catch(() => {})
  }, [])

  const refreshSummary = useCallback(() => {
    dashboardApi
      .summary()
      .then(setSummary)
      .catch(() => {})
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await documentsApi.list({
        q: search || undefined,
        category: activeCategory !== 'all' ? activeCategory : undefined,
        status: filter !== 'all' ? filter : undefined,
        limit: 100,
      })
      setDocs(data?.documents || [])
      setTotal(data?.total || 0)
    } catch (err) {
      setDocs([])
      setTotal(0)
      setError(err.message || 'Could not load your documents.')
    } finally {
      setLoading(false)
    }
  }, [search, activeCategory, filter])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    setSelected([])
    setOpenMenu(null)
  }, [search, activeCategory, filter])

  const sorted = useMemo(() => {
    const list = [...docs]
    if (sort === 'name') return list.sort((a, b) => a.name.localeCompare(b.name))
    if (sort === 'expiry') {
      return list.sort((a, b) => {
        if (!a.expiry_date) return 1
        if (!b.expiry_date) return -1
        return a.expiry_date.localeCompare(b.expiry_date)
      })
    }
    return list
  }, [docs, sort])

  const validCount = summary
    ? Math.max(0, summary.documents_total - summary.expiring_in_30_days - summary.documents_expired)
    : 0
  const counts = {
    all: summary?.documents_total ?? 0,
    valid: validCount,
    expiring: summary?.expiring_in_30_days ?? 0,
    expired: summary?.documents_expired ?? 0,
  }

  const heading = category || 'All documents'
  const visibleBytes = docs.reduce((sum, doc) => sum + (doc.file_size_bytes || 0), 0)

  function toggle(id) {
    setSelected((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  }

  async function removeDoc(doc) {
    setOpenMenu(null)
    setBusy(true)
    try {
      await documentsApi.remove(doc.public_id)
      setDocs((list) => list.filter((item) => item.public_id !== doc.public_id))
      setTotal((count) => Math.max(0, count - 1))
      setSelected((list) => list.filter((id) => id !== doc.public_id))
      refreshSummary()
      notify('Document moved to trash')
    } catch (err) {
      notify(err.message || 'Could not delete that document.')
    } finally {
      setBusy(false)
    }
  }

  async function removeSelected() {
    if (!selected.length) return
    setBusy(true)
    const ids = [...selected]
    try {
      await Promise.all(ids.map((id) => documentsApi.remove(id)))
      setDocs((list) => list.filter((doc) => !ids.includes(doc.public_id)))
      setTotal((count) => Math.max(0, count - ids.length))
      setSelected([])
      refreshSummary()
      notify(`${ids.length} document${ids.length === 1 ? '' : 's'} moved to trash`)
    } catch (err) {
      notify(err.message || 'Could not delete the selected documents.')
      await load()
    } finally {
      setBusy(false)
    }
  }

  function download(doc) {
    window.open(documentsApi.downloadUrl(doc.public_id), '_blank', 'noopener')
  }

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <div className="crumbs">
            <Link to="/app/documents">Documents</Link>
            {category && (
              <>
                <span className="sep">›</span>
                <span>{category}</span>
              </>
            )}
          </div>
          <h1 className="page-title">{heading}</h1>
          <p className="page-sub">
            {loading ? 'Loading your vault…' : `${total} document${total === 1 ? '' : 's'} · ${formatFileSize(visibleBytes)} · AES-256 encrypted`}
          </p>
        </div>
        <div className="page-actions">
          <div className="view-toggle">
            <button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label="Grid view">
              <LayoutGrid size={15} />
            </button>
            <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="List view">
              <List size={15} />
            </button>
          </div>
          <button className="btn btn-primary" onClick={() => navigate('/app/upload')}>
            <Upload size={14} /> Upload document
          </button>
        </div>
      </div>

      <div className="docs-toolbar docs-toolbar-real">
        <label className="docs-search">
          <Search size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, file or note…"
            aria-label="Search documents"
          />
          {query && (
            <button className="docs-search-clear" onClick={() => setQuery('')} aria-label="Clear search">
              <X size={13} />
            </button>
          )}
        </label>

        <div className="filter-chips">
          {statusOptions.map((option) => (
            <button
              key={option.key}
              className={`filter-chip ${filter === option.key ? 'active' : ''}`}
              onClick={() => setFilter(option.key)}
            >
              {option.label}
              <span>{counts[option.key]}</span>
            </button>
          ))}
        </div>

        <div className="docs-selects">
          <label className="docs-select">
            <span>Category</span>
            <select value={activeCategory} onChange={(e) => setActiveCategory(e.target.value)}>
              <option value="all">All categories</option>
              {(categories.length
                ? categories
                : Object.entries(categorySlugs).map(([slug, name]) => ({ slug, name }))
              ).map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
            <ChevronDown size={12} />
          </label>
          <label className="docs-select">
            <span>Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value)}>
              <option value="recent">Recently added</option>
              <option value="expiry">Expiry date</option>
              <option value="name">Name</option>
            </select>
            <ChevronDown size={12} />
          </label>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="selection-bar fade-up">
          <span className="selection-count">{selected.length} selected</span>
          <button className="selection-action danger" onClick={removeSelected} disabled={busy}>
            <Trash2 size={14} /> {busy ? 'Moving…' : 'Delete'}
          </button>
          <button className="selection-clear" onClick={() => setSelected([])}>
            <X size={14} /> Clear
          </button>
        </div>
      )}

      {error && (
        <div className="docs-error">
          {error}
          <button className="btn btn-white btn-sm" onClick={load}>Try again</button>
        </div>
      )}

      {!error && loading && (
        <section className="panel docs-panel">
          <div className="docs-loading">Loading documents…</div>
        </section>
      )}

      {!error && !loading && docs.length === 0 && (
        <section className="panel docs-empty">
          <span className="docs-empty-icon"><ShieldCheck size={22} /></span>
          <h2>{search || filter !== 'all' || activeCategory !== 'all' ? 'No documents match this view' : 'Your vault is empty'}</h2>
          <p>
            {search || filter !== 'all' || activeCategory !== 'all'
              ? 'Try a different search, status or category.'
              : 'Upload your first document. It is encrypted with AES-256 before it reaches storage.'}
          </p>
          {search || filter !== 'all' || activeCategory !== 'all' ? (
            <button
              className="btn btn-white btn-sm"
              onClick={() => {
                setQuery('')
                setFilter('all')
                setActiveCategory('all')
              }}
            >
              Clear filters
            </button>
          ) : (
            <button className="btn btn-primary btn-sm" onClick={() => navigate('/app/upload')}>
              <Upload size={13} /> Upload a document
            </button>
          )}
        </section>
      )}

      {!error && !loading && docs.length > 0 && view === 'list' && (
        <section className="panel docs-panel">
          <div className="docs-table">
            <div className="docs-thead">
              <span className="check-cell">
                <button
                  className={`checkbox small ${selected.length === sorted.length ? 'checked' : ''}`}
                  onClick={() => setSelected(selected.length === sorted.length ? [] : sorted.map((d) => d.public_id))}
                  aria-label="Select all"
                >
                  {selected.length === sorted.length && <Check size={9} />}
                </button>
              </span>
              <span />
              <span>Name</span>
              <span>Category</span>
              <span>Expiry</span>
              <span>Status</span>
              <span>Size</span>
              <span>Added</span>
              <span />
            </div>

            {sorted.map((doc) => {
              const Icon = docIcon(doc)
              const isSel = selected.includes(doc.public_id)
              return (
                <div
                  className={`docs-tr ${isSel ? 'selected' : ''}`}
                  key={doc.public_id}
                  onClick={(e) => {
                    if (e.target.closest('button')) return
                    navigate(`/app/documents/${doc.public_id}`)
                  }}
                >
                  <span className="check-cell">
                    <button
                      className={`checkbox small ${isSel ? 'checked' : ''}`}
                      onClick={() => toggle(doc.public_id)}
                      aria-label={`Select ${doc.name}`}
                    >
                      {isSel && <Check size={9} />}
                    </button>
                  </span>
                  <span className="doc-icon">
                    <Icon size={15} strokeWidth={1.7} />
                  </span>
                  <span className="doc-name">
                    <strong>{doc.name}</strong>
                    <small>{doc.original_filename || 'Encrypted document'}</small>
                  </span>
                  <span className="doc-tags">
                    <span className="tag">{doc.category || 'Other'}</span>
                  </span>
                  <span className="doc-expiry">
                    <strong>{doc.expiry_date ? formatDate(`${doc.expiry_date}T00:00:00`) : '—'}</strong>
                    <small>{daysLabel(doc)}</small>
                  </span>
                  <span>
                    <span className={`pill ${statusTone(doc.status)}`}>
                      <span className="dot" style={{ background: 'currentColor' }} />
                      {statusLabel(doc.status)}
                    </span>
                  </span>
                  <span className="doc-meta">{formatFileSize(doc.file_size_bytes)}</span>
                  <span className="doc-meta">{formatDate(doc.created_at)}</span>
                  <span className="row-menu-cell" ref={openMenu === doc.public_id ? menuRef : null}>
                    <button
                      className="icon-btn bare row-more"
                      onClick={() => setOpenMenu(openMenu === doc.public_id ? null : doc.public_id)}
                      aria-label={`Actions for ${doc.name}`}
                    >
                      <MoreVertical size={15} />
                    </button>
                    {openMenu === doc.public_id && (
                      <div className="row-menu fade-up">
                        <button onClick={() => navigate(`/app/documents/${doc.public_id}`)}>
                          <Eye size={13} /> Open
                        </button>
                        <button onClick={() => { setOpenMenu(null); download(doc) }}>
                          <Download size={13} /> Download
                        </button>
                        <button className="danger" onClick={() => removeDoc(doc)} disabled={busy}>
                          <Trash2 size={13} /> Move to trash
                        </button>
                      </div>
                    )}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="docs-foot">
            <span>Showing {sorted.length} of {total} document{total === 1 ? '' : 's'}</span>
            <span className="docs-foot-note">Encrypted at rest · owner-only access</span>
          </div>
        </section>
      )}

      {!error && !loading && docs.length > 0 && view === 'grid' && (
        <div className="doc-grid">
          {sorted.map((doc) => {
            const Icon = docIcon(doc)
            return (
              <button className="doc-card" key={doc.public_id} onClick={() => navigate(`/app/documents/${doc.public_id}`)}>
                <span className="doc-thumb large">
                  <Icon size={28} strokeWidth={1.4} />
                </span>
                <span className="doc-card-row">
                  <span className="doc-card-copy">
                    <strong>{doc.name}</strong>
                    <small>{doc.category || 'Other'} · {formatFileSize(doc.file_size_bytes)}</small>
                  </span>
                  <span className={`pill ${statusTone(doc.status)}`}>{statusLabel(doc.status)}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </AppShell>
  )
}
