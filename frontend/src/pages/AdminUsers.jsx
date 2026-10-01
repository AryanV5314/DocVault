import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Download, KeyRound, Plus, RefreshCw, Search, X } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { adminApi } from '../lib/api'
import {
  formatBytes,
  formatCount,
  formatDate,
  formatNumber,
  initials,
  relativeTime,
} from '../lib/format'
import { useUI } from '../ui'

const PAGE_SIZE = 10

const CATEGORIES = [
  { key: 'all', label: 'All accounts' },
  { key: 'active', label: 'Active' },
  { key: 'pending', label: 'Pending invites' },
  { key: 'suspended', label: 'Suspended' },
  { key: 'at_risk', label: 'Needs attention' },
]

const STATUS_TONES = { active: 'green', pending: 'amber', suspended: 'red' }

const AVATAR_TONES = ['dark', 'brown', 'green', 'slate']

function statusLabel(status) {
  return status.charAt(0).toUpperCase() + status.slice(1)
}

export default function AdminUsers() {
  const { notify } = useUI()
  const [adminKey, setAdminKey] = useState(
    () => localStorage.getItem('docvault.adminKey') || import.meta.env.VITE_ADMIN_API_KEY || '',
  )
  const [keyInput, setKeyInput] = useState(adminKey)
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [data, setData] = useState(null)

  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [plan, setPlan] = useState('')
  const [sort, setSort] = useState('recent')
  const [page, setPage] = useState(1)

  const [inviteOpen, setInviteOpen] = useState(false)
  const [invite, setInvite] = useState({ name: '', email: '' })
  const [inviteError, setInviteError] = useState('')
  const [inviting, setInviting] = useState(false)
  const [selectedUser, setSelectedUser] = useState(null)
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async () => {
    if (!adminKey) return
    setLoading(true)
    setError('')
    try {
      const next = await adminApi.getUsers(adminKey, {
        q: query || undefined,
        category,
        plan: plan || undefined,
        sort,
        page,
        page_size: PAGE_SIZE,
      })
      setData(next)
      setConnected(true)
    } catch (err) {
      setConnected(false)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [adminKey, query, category, plan, sort, page])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const handle = setTimeout(() => {
      if (search.trim() !== query) {
        setQuery(search.trim())
        setPage(1)
      }
    }, 300)
    return () => clearTimeout(handle)
  }, [search, query])

  function connect(event) {
    event.preventDefault()
    const nextKey = keyInput.trim()
    if (!nextKey) {
      setError('Enter the ADMIN_API_KEY configured for the admin service.')
      return
    }
    localStorage.setItem('docvault.adminKey', nextKey)
    if (nextKey === adminKey) load()
    else setAdminKey(nextKey)
  }

  function chooseCategory(next) {
    setCategory(next)
    setPage(1)
  }

  async function exportReport() {
    if (!adminKey) return
    setExporting(true)
    try {
      const { blob, filename } = await adminApi.exportUsers(adminKey, {
        q: query || undefined,
        category,
        plan: plan || undefined,
        sort,
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename || 'docvault-users.csv'
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
      notify(`Exported ${formatCount(data?.total ?? 0)} users`)
    } catch (err) {
      notify(err.message)
    } finally {
      setExporting(false)
    }
  }

  function openInvite() {
    setInvite({ name: '', email: '' })
    setInviteError('')
    setInviteOpen(true)
  }

  async function submitInvite(event) {
    event.preventDefault()
    setInviting(true)
    setInviteError('')
    try {
      await adminApi.inviteUser(adminKey, {
        name: invite.name.trim(),
        email: invite.email.trim(),
      })
      setInviteOpen(false)
      notify(`Invitation created for ${invite.email.trim()}`)
      setSearch('')
      setQuery('')
      setCategory('all')
      setPlan('')
      setPage(1)
    } catch (err) {
      setInviteError(err.message)
    } finally {
      setInviting(false)
    }
  }

  const subtitle = 'Accounts, plans, storage and verification, read live from MySQL.'

  if (!connected) {
    return (
      <AdminLayout title="Users & workspaces" subtitle={subtitle}>
        {loading ? (
          <section className="panel">
            <p className="panel-empty">Reading accounts from MySQL…</p>
          </section>
        ) : (
          <section className="panel content-gate">
            <div className="content-gate-icon">
              <KeyRound size={22} />
            </div>
            <span className="eyebrow">ADMIN API AUTHENTICATION</span>
            <h2 className="serif">Connect to the admin service.</h2>
            <p>
              Account data is read through the admin API, which is protected by{' '}
              <code>ADMIN_API_KEY</code>. Enter it to browse, invite and export users.
            </p>
            <form className="content-key-row" onSubmit={connect}>
              <input
                type="password"
                value={keyInput}
                onChange={(event) => setKeyInput(event.target.value)}
                placeholder="ADMIN_API_KEY"
                autoComplete="current-password"
              />
              <button className="btn btn-primary" type="submit" disabled={loading}>
                {loading ? 'Connecting…' : 'Connect'}
              </button>
            </form>
            {error && (
              <div className="content-alert">
                <AlertCircle size={14} /> {error}
              </div>
            )}
            <p className="content-hint">
              Local compose default: <code>docvault-admin-dev-key</code>. Change it in your{' '}
              <code>.env</code> before exposing the admin service.
            </p>
          </section>
        )}
      </AdminLayout>
    )
  }

  const counts = data?.counts ?? { all: 0, active: 0, pending: 0, suspended: 0, at_risk: 0 }
  const users = data?.items ?? []
  const total = data?.total ?? 0
  const pageStart = total === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const pageEnd = Math.min(page * PAGE_SIZE, total)
  const activeShare = counts.all ? Math.round((counts.active / counts.all) * 100) : 0

  return (
    <AdminLayout
      title="Users & workspaces"
      subtitle={subtitle}
      actions={
        <>
          <button className="btn btn-white" onClick={exportReport} disabled={exporting || !total}>
            <Download size={14} /> {exporting ? 'Exporting…' : 'Export report'}
          </button>
          <button className="btn btn-primary" onClick={openInvite}>
            <Plus size={14} /> Invite user
          </button>
        </>
      }
    >
      {error && (
        <div className="content-alert">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">TOTAL ACCOUNTS</div>
          <div className="stat-value">{formatCount(counts.all)}</div>
          <div className="stat-foot">
            {formatCount(counts.active)} active · {formatCount(counts.pending)} pending
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">ACTIVE USERS</div>
          <div className="stat-value">{formatCount(counts.active)}</div>
          <div className="stat-foot">{activeShare}% of accounts</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PENDING INVITES</div>
          <div className="stat-value">{formatCount(counts.pending)}</div>
          <div className="stat-foot">Awaiting email verification</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">NEEDS ATTENTION</div>
          <div className="stat-value">{formatCount(counts.at_risk)}</div>
          <div className="stat-foot">Storage above 90% or payment due</div>
        </div>
      </div>

      <div className="content-tabs">
        {CATEGORIES.map((item) => (
          <button
            key={item.key}
            className={`content-tab ${category === item.key ? 'active' : ''}`}
            onClick={() => chooseCategory(item.key)}
          >
            {item.label}
            <em>{formatCount(counts[item.key] ?? 0)}</em>
          </button>
        ))}
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email or company…"
            />
          </label>
          <select
            className="admin-filter-select"
            value={plan}
            onChange={(event) => {
              setPlan(event.target.value)
              setPage(1)
            }}
          >
            <option value="">All plans</option>
            {(data?.plans ?? []).map((option) => (
              <option key={option.key} value={option.key}>
                {option.name}
              </option>
            ))}
          </select>
          <select
            className="admin-filter-select"
            value={sort}
            onChange={(event) => {
              setSort(event.target.value)
              setPage(1)
            }}
          >
            <option value="recent">Recently joined</option>
            <option value="name">Name (A–Z)</option>
            <option value="storage">Storage used</option>
            <option value="documents">Documents</option>
          </select>
          <button className="btn btn-white" onClick={load} disabled={loading}>
            <RefreshCw size={13} /> {loading ? 'Loading…' : 'Refresh'}
          </button>
          <button className="btn btn-primary" onClick={openInvite}>
            <Plus size={14} /> Invite
          </button>
        </div>

        <div className="admin-table">
          <div className="admin-table-head admin-user-directory-cols">
            <span>USER</span>
            <span>PLAN</span>
            <span>STATUS</span>
            <span>STORAGE</span>
            <span>DOCS</span>
            <span>LAST ACTIVE</span>
            <span>JOINED</span>
            <span />
          </div>
          {users.map((user, index) => (
            <div className="admin-table-row admin-user-directory-cols" key={user.id}>
              <div className="admin-user-cell">
                <span className={`avatar small ${AVATAR_TONES[index % AVATAR_TONES.length]}`}>
                  {initials(user.name)}
                </span>
                <span className="admin-user-copy">
                  <strong>{user.name}</strong>
                  <small>{user.email}</small>
                </span>
              </div>
              <span><span className={`plan-chip ${user.plan_key}`}>{user.plan}</span></span>
              <span>
                <span className={`pill ${STATUS_TONES[user.status] ?? 'plain'}`}>
                  {statusLabel(user.status)}
                </span>
              </span>
              <span className="mono">
                {user.storage_limit_bytes
                  ? `${formatBytes(user.storage_used_bytes)} / ${formatBytes(user.storage_limit_bytes)}`
                  : '—'}
              </span>
              <span>{formatCount(user.document_count)}</span>
              <span>{relativeTime(user.last_login_at)}</span>
              <span>{formatDate(user.created_at)}</span>
              <button className="link-accent" onClick={() => setSelectedUser(user)}>
                Details
              </button>
            </div>
          ))}
          {!users.length && !loading && (
            <p className="admin-empty">No accounts match these filters.</p>
          )}
          {!users.length && loading && <p className="admin-empty">Loading accounts…</p>}
        </div>

        <div className="admin-pagination">
          <span>
            {total ? `Showing ${pageStart}–${pageEnd} of ${formatCount(total)}` : 'No accounts'}
          </span>
          <div>
            <button
              className="btn btn-white"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1 || loading}
            >
              Previous
            </button>
            <button
              className="btn btn-white"
              onClick={() => setPage((current) => current + 1)}
              disabled={pageEnd >= total || loading}
            >
              Next
            </button>
          </div>
        </div>
      </section>

      {selectedUser && (
        <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
          <section
            className="panel admin-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedUser.name} account details`}
          >
            <div className="panel-head">
              <span className="panel-title">Account details</span>
              <button className="content-icon-btn" onClick={() => setSelectedUser(null)} aria-label="Close">
                <X size={14} />
              </button>
            </div>
            <div className="admin-modal-body">
              <div className="admin-modal-id">
                <span className="avatar small dark">{initials(selectedUser.name)}</span>
                <div>
                  <strong>{selectedUser.name}</strong>
                  <small>{selectedUser.email}</small>
                </div>
                <span className={`pill ${STATUS_TONES[selectedUser.status] ?? 'plain'}`}>
                  {statusLabel(selectedUser.status)}
                </span>
              </div>
              <dl className="admin-detail-grid">
                <div><dt>Plan</dt><dd>{selectedUser.plan}</dd></div>
                <div><dt>Subscription</dt><dd>{selectedUser.subscription_status || 'No active subscription'}</dd></div>
                <div><dt>Storage</dt><dd>{formatBytes(selectedUser.storage_used_bytes)} of {formatBytes(selectedUser.storage_limit_bytes)}</dd></div>
                <div><dt>Documents</dt><dd>{formatNumber(selectedUser.document_count)}</dd></div>
                <div><dt>Teams</dt><dd>{formatNumber(selectedUser.team_count)}</dd></div>
                <div><dt>Email verified</dt><dd>{selectedUser.email_verified ? 'Yes' : 'No'}</dd></div>
                <div><dt>Two-factor</dt><dd>{selectedUser.two_factor_enabled ? 'Enabled' : 'Off'}</dd></div>
                <div><dt>Phone</dt><dd>{selectedUser.phone || '—'}</dd></div>
                <div><dt>Company</dt><dd>{selectedUser.company || '—'}</dd></div>
                <div><dt>Job title</dt><dd>{selectedUser.job_title || '—'}</dd></div>
                <div><dt>Last active</dt><dd>{relativeTime(selectedUser.last_login_at)}</dd></div>
                <div><dt>Joined</dt><dd>{formatDate(selectedUser.created_at)}</dd></div>
                <div><dt>Account ID</dt><dd>#{selectedUser.id}</dd></div>
              </dl>
            </div>
            <div className="content-editor-foot">
              <button className="btn btn-white" onClick={() => setSelectedUser(null)}>Close</button>
            </div>
          </section>
        </div>
      )}

      {inviteOpen && (
        <div className="modal-overlay" onClick={() => setInviteOpen(false)}>
          <form
            className="panel admin-modal"
            onSubmit={submitInvite}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="panel-head">
              <span className="panel-title">Invite a user</span>
              <button
                type="button"
                className="content-icon-btn"
                onClick={() => setInviteOpen(false)}
                aria-label="Close"
              >
                <X size={14} />
              </button>
            </div>
            <div className="content-form-grid padded">
              <label className="content-field">
                <span>Full name</span>
                <input
                  value={invite.name}
                  onChange={(event) => setInvite((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Ritu Mehta"
                  required
                  maxLength={150}
                />
              </label>
              <label className="content-field">
                <span>Email address</span>
                <input
                  type="email"
                  value={invite.email}
                  onChange={(event) => setInvite((current) => ({ ...current, email: event.target.value }))}
                  placeholder="ritu@mehtaco.in"
                  required
                  maxLength={190}
                />
              </label>
              <p className="content-hint wide">
                The invitation creates a pending account in MySQL. The user must verify this
                email address before signing in.
              </p>
              {inviteError && (
                <div className="content-alert wide">
                  <AlertCircle size={14} /> {inviteError}
                </div>
              )}
            </div>
            <div className="content-editor-foot">
              <button type="button" className="btn btn-white" onClick={() => setInviteOpen(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" type="submit" disabled={inviting}>
                <Plus size={14} /> {inviting ? 'Creating…' : 'Create invite'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AdminLayout>
  )
}
