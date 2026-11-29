import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Plus,
  Search,
  Filter,
  Copy,
  Link2,
  Lock,
  Loader2,
  AlertCircle,
  Eye,
  Download,
  PencilLine,
  Power,
  Ban,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { useUI } from '../ui'
import { sharingApi } from '../lib/sharingApi'
import { formatDate } from '../lib/format'

const TABS = ['Active', 'Inactive', 'Expired', 'Revoked']

const PERMISSIONS = [
  { value: 'all', label: 'All permissions' },
  { value: 'view', label: 'View only' },
  { value: 'download', label: 'Can download' },
  { value: 'edit', label: 'Can edit' },
  { value: 'password', label: 'Password protected' },
]

function linkFor(share) {
  return `${window.location.origin}/s/${share.public_id}`
}

function expiryText(share) {
  if (!share.expires_at) return { label: 'Never', sub: 'No expiry date' }
  const when = new Date(share.expires_at)
  if (Number.isNaN(when.getTime())) return { label: 'Custom', sub: '' }
  const days = Math.ceil((when.getTime() - Date.now()) / 86_400_000)
  if (when.getTime() <= Date.now()) return { label: 'Expired', sub: formatDate(share.expires_at), urgent: true }
  if (days <= 1) return { label: 'Within 24h', sub: formatDate(share.expires_at), urgent: true }
  return { label: `in ${days} days`, sub: formatDate(share.expires_at) }
}

function statusTab(share) {
  if (share.status === 'exhausted') return 'Expired'
  return share.status.charAt(0).toUpperCase() + share.status.slice(1)
}

function AccessIcon({ type }) {
  if (type === 'edit') return <PencilLine size={12} />
  if (type === 'download') return <Download size={12} />
  return <Eye size={12} />
}

export default function SharedLinks() {
  const { openShare, notify } = useUI()
  const [tab, setTab] = useState('Active')
  const [query, setQuery] = useState('')
  const [permission, setPermission] = useState('all')
  const [permissionOpen, setPermissionOpen] = useState(false)
  const [shares, setShares] = useState([])
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirming, setConfirming] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [rows, stats] = await Promise.all([sharingApi.list(), sharingApi.summary()])
      setShares(Array.isArray(rows) ? rows : [])
      setSummary(stats)
    } catch (err) {
      setError(err.message || 'Could not load your share links.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const counts = useMemo(() => {
    const base = { Active: 0, Inactive: 0, Expired: 0, Revoked: 0 }
    shares.forEach((share) => {
      const key = statusTab(share)
      if (key in base) base[key] += 1
    })
    return base
  }, [shares])

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase()
    return shares.filter((share) => {
      if (statusTab(share) !== tab) return false
      if (term && !share.document_name.toLowerCase().includes(term) && !share.public_id.toLowerCase().includes(term)) {
        return false
      }
      if (permission === 'password') return share.has_password
      if (permission !== 'all') return share.access_type === permission
      return true
    })
  }, [shares, tab, query, permission])

  async function copy(share) {
    const value = linkFor(share)
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      window.prompt('Copy this link', value)
    }
    notify('Share link copied')
  }

  async function act(share, action) {
    if (action === 'delete' && confirming !== share.public_id) {
      setConfirming(share.public_id)
      window.setTimeout(() => setConfirming(''), 4000)
      return
    }
    setBusy(share.public_id + action)
    try {
      if (action === 'activate') {
        await sharingApi.activate(share.public_id)
        notify('Share link activated again')
      } else if (action === 'deactivate') {
        await sharingApi.deactivate(share.public_id)
        notify('Share link deactivated')
      } else if (action === 'revoke') {
        await sharingApi.revoke(share.public_id)
        notify('Share link revoked permanently')
      } else if (action === 'delete') {
        await sharingApi.remove(share.public_id)
        notify('Share link deleted')
      }
      await load()
    } catch (err) {
      notify(err.message || 'That action could not be completed.')
    } finally {
      setBusy('')
      setConfirming('')
    }
  }

  const permissionLabel = PERMISSIONS.find((item) => item.value === permission)?.label || 'Permission'

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Shared Links</h1>
          <p className="page-sub">Every live, paused and revoked link to your documents, in one place.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => openShare()}>
            <Plus size={14} /> New share
          </button>
        </div>
      </div>

      <div className="expiry-stats links-stats">
        <div className="expiry-stat">
          <span className="es-num">{summary?.active ?? counts.Active}</span>
          <span>
            <strong>Active links</strong>
            <small>
              {summary?.expiring_24h ? `${summary.expiring_24h} expire within 24 hours` : 'None expiring soon'}
            </small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num">{summary?.views ?? 0}</span>
          <span>
            <strong>Total views</strong>
            <small>{summary?.downloads ?? 0} downloads recorded</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num">{summary?.password_protected ?? 0}</span>
          <span>
            <strong>Password protected</strong>
            <small>of {summary?.total ?? shares.length} links</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num">{(summary?.expired ?? 0) + (summary?.revoked ?? 0)}</span>
          <span>
            <strong>Expired or revoked</strong>
            <small>No longer reachable</small>
          </span>
        </div>
      </div>

      <section className="panel links-panel">
        <div className="links-tabs">
          <div className="tabs">
            {TABS.map((label) => (
              <button key={label} className={tab === label ? 'active' : ''} onClick={() => setTab(label)}>
                {label} · {counts[label]}
              </button>
            ))}
          </div>
          <div className="links-tools">
            <label className="mini-search">
              <Search size={13} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search links" />
            </label>
            <div className="permission-wrap">
              <button className="select-btn" onClick={() => setPermissionOpen((value) => !value)}>
                <Filter size={13} /> {permission === 'all' ? 'Permission' : permissionLabel}
              </button>
              {permissionOpen && (
                <div className="mini-menu fade-up">
                  {PERMISSIONS.map((item) => (
                    <button
                      key={item.value}
                      className={permission === item.value ? 'active' : ''}
                      onClick={() => {
                        setPermission(item.value)
                        setPermissionOpen(false)
                      }}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {loading && (
          <div className="links-empty">
            <Loader2 size={18} className="spin" />
            <strong>Loading your share links…</strong>
          </div>
        )}

        {!loading && error && (
          <div className="links-empty">
            <AlertCircle size={18} />
            <strong>{error}</strong>
            <button className="btn btn-white" onClick={load}>
              Try again
            </button>
          </div>
        )}

        {!loading && !error && visible.length > 0 && (
          <div className="links-table">
            <div className="links-thead">
              <span>DOCUMENT</span>
              <span>LINK</span>
              <span>ACCESS</span>
              <span>VIEWS</span>
              <span>EXPIRES</span>
              <span />
            </div>
            {visible.map((share) => {
              const expiry = expiryText(share)
              const paused = share.status === 'inactive'
              const dead = share.status === 'revoked' || share.status === 'expired'
              return (
                <div className={`links-tr ${share.status}`} key={share.public_id}>
                  <div className="link-doc">
                    <span className="doc-icon">
                      <Link2 size={15} strokeWidth={1.7} />
                    </span>
                    <span>
                      <strong>{share.document_name}</strong>
                      <small>
                        {share.document_file_type ? `${share.document_file_type.toUpperCase()} · ` : ''}
                        Created {share.created_at ? formatDate(share.created_at) : 'recently'}
                      </small>
                    </span>
                  </div>
                  <div className="link-code">
                    <span>{linkFor(share).replace(/^https?:\/\//, '')}</span>
                    <button className="icon-btn bare copy-mini" onClick={() => copy(share)} aria-label="Copy link">
                      <Copy size={13} />
                    </button>
                  </div>
                  <div className="link-access">
                    <span className={`access-pill ${share.access_type === 'view' ? '' : 'edit'}`}>
                      <AccessIcon type={share.access_type} /> {share.access_type === 'view' ? 'View only' : share.access_type === 'edit' ? 'Can edit' : 'Can download'}
                    </span>
                    <span className="access-note">
                      {share.has_password ? (
                        <>
                          <Lock size={10} /> Password
                        </>
                      ) : (
                        'No password'
                      )}
                      {share.allow_download ? ' · download on' : ' · download off'}
                      {share.allow_print ? ' · print on' : ' · print off'}
                    </span>
                  </div>
                  <div className="link-views">
                    <span>
                      {share.view_count}
                      {share.max_views ? ` of ${share.max_views}` : <em> · no limit</em>}
                    </span>
                    {share.max_views && (
                      <span className="progress">
                        <span style={{ width: `${Math.min(100, (share.view_count / share.max_views) * 100)}%` }} />
                      </span>
                    )}
                    {share.download_count > 0 && <small className="muted">{share.download_count} downloads</small>}
                  </div>
                  <div className={`link-expiry ${expiry.urgent ? 'urgent' : ''}`}>
                    <strong>{expiry.label}</strong>
                    <small>{expiry.sub}</small>
                  </div>
                  <div className="link-row-actions">
                    {!dead && (
                      <button
                        className="icon-btn bare"
                        title={paused ? 'Activate link' : 'Deactivate link'}
                        disabled={busy === share.public_id + (paused ? 'activate' : 'deactivate')}
                        onClick={() => act(share, paused ? 'activate' : 'deactivate')}
                      >
                        <Power size={14} />
                      </button>
                    )}
                    {share.status !== 'revoked' ? (
                      <button
                        className="revoke-link"
                        disabled={busy === share.public_id + 'revoke'}
                        onClick={() => act(share, 'revoke')}
                        title="Revoke permanently"
                      >
                        <Ban size={12} /> Revoke
                      </button>
                    ) : (
                      <button
                        className="revoke-link"
                        disabled={busy === share.public_id + 'delete'}
                        onClick={() => act(share, 'delete')}
                      >
                        {confirming === share.public_id ? 'Confirm delete' : 'Delete'}
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        {!loading && !error && visible.length === 0 && (
          <div className="links-empty">
            <div className="eyebrow">{tab} links</div>
            <h3 className="serif">
              {tab === 'Active'
                ? 'No active share links yet.'
                : tab === 'Inactive'
                  ? 'No paused links.'
                  : tab === 'Expired'
                    ? 'Nothing here has expired.'
                    : 'No links have been revoked.'}
            </h3>
            <p>
              {tab === 'Active'
                ? 'Create a restricted link with a password, expiry date and download rules.'
                : tab === 'Inactive'
                  ? 'Deactivated links stop working immediately and can be switched back on here.'
                  : tab === 'Expired'
                    ? 'Expired links stay listed for your records; extend or recreate one from a share.'
                    : 'Revoked links are permanently dead and stay visible for the audit trail.'}
            </p>
            <button className="btn btn-white" onClick={() => openShare()}>
              Create a new share
            </button>
          </div>
        )}
      </section>
    </AppShell>
  )
}
