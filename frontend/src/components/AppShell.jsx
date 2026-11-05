import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutGrid,
  FileText,
  Upload,
  Clock,
  Share2,
  Trash2,
  Shield,
  Settings,
  Search,
  Bell,
  Plus,
  ChevronDown,
  ChevronsUpDown,
  Users,
  Cloud,
} from 'lucide-react'
import Logo from './Logo'
import { categories } from '../data'
import { useUI } from '../ui'
import { dashboardApi } from '../lib/authApi'
import { initials, useSession } from '../lib/session'
import { formatBytes, formatCount } from '../lib/format'

function storageLabel(bytes) {
  if (!bytes) return '0 MB'
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`
  return `${Math.max(1, Math.round(bytes / (1024 * 1024)))} MB`
}

const personalNav = [
  { label: 'Dashboard', to: '/app/dashboard', icon: LayoutGrid },
  { label: 'Documents', to: '/app/documents', icon: FileText, count: '47' },
  { label: 'Upload', to: '/app/upload', icon: Upload },
  { label: 'Expiry tracker', to: '/app/expiry', icon: Clock, count: '4', warn: true },
  { label: 'Shared links', to: '/app/shared', icon: Share2, count: '6' },
  { label: 'Trash', to: '/app/trash', icon: Trash2 },
]

const teamNav = [
  { label: 'Dashboard', to: '/app/dashboard', icon: LayoutGrid },
  { label: 'Documents', to: '/app/documents', icon: FileText, count: '212' },
  { label: 'Upload', to: '/app/upload', icon: Upload },
  { label: 'Expiry tracker', to: '/app/expiry', icon: Clock, count: '9', warn: true },
  { label: 'Shared links', to: '/app/shared', icon: Share2, count: '14' },
  { label: 'Team', to: '/app/team', icon: Users },
  { label: 'Trash', to: '/app/trash', icon: Trash2 },
]

export function Sidebar({ vault = 'personal' }) {
  const location = useLocation()
  const navigate = useNavigate()
  const team = vault === 'team'
  const { user } = useSession()
  const [counts, setCounts] = useState(null)

  useEffect(() => {
    if (team) return undefined
    let active = true
    dashboardApi
      .summary()
      .then((data) => {
        if (active) setCounts(data)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [team])

  const storageUsed = counts?.storage_used_bytes ?? 0
  const storageLimit = counts?.storage_limit_bytes ?? 0

  const nav = (team ? teamNav : personalNav).map((item) => {
    if (team || !counts) return item
    if (item.label === 'Documents') {
      return { ...item, count: counts.documents_total ? formatCount(counts.documents_total) : undefined }
    }
    if (item.label === 'Expiry tracker') {
      return { ...item, count: counts.expiring_in_30_days ? formatCount(counts.expiring_in_30_days) : undefined }
    }
    if (item.label === 'Shared links') {
      return { ...item, count: counts.active_share_links ? formatCount(counts.active_share_links) : undefined }
    }
    return item
  })
  const activeCategory = location.pathname.includes('/documents/identity') ? 'Identity' : null
  const activePath = location.pathname

  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <Link to="/" className="sidebar-logo">
          <Logo />
        </Link>

        <button className="vault-switcher">
          <span className={`avatar ${team ? 'accent' : ''}`}>{team ? 'PS' : initials(user)}</span>
          <span className="vault-name">
            <strong>{team ? 'Patel & Shah CA' : `${(user?.display_name || user?.name || 'My').split(' ')[0]}'s vault`}</strong>
            <span>{team ? 'Team · 6 members' : 'Personal · Free plan'}</span>
          </span>
          <ChevronsUpDown size={13} className="vault-caret" />
        </button>

        <nav className="side-nav">
          {nav.map((item) => {
            const Icon = item.icon
            const isActive =
              item.label === 'Documents'
                ? activePath.startsWith('/app/documents')
                : activePath === item.to
            return (
              <NavLink
                key={item.label}
                to={item.to}
                className={`side-item ${isActive ? 'active' : ''}`}
              >
                <Icon size={15} strokeWidth={1.7} />
                <span className="side-label">{item.label}</span>
                {item.count && <span className={`side-count ${item.warn ? 'warn' : ''}`}>{item.count}</span>}
              </NavLink>
            )
          })}
        </nav>

        <div className="side-section">
          <div className="eyebrow side-section-title">{team ? 'Shared folders' : 'Categories'}</div>
          {team ? (
            <>
              {[
                ['Client KYC', '64'],
                ['GST filings', '88'],
                ['Firm records', '31'],
              ].map(([name, count]) => (
                <button key={name} className="side-item category">
                  <span className="cat-square" />
                  <span className="side-label">{name}</span>
                  <span className="side-count">{count}</span>
                </button>
              ))}
            </>
          ) : (
            categories.map((cat) => (
              <button
                key={cat.name}
                className={`side-item category ${activeCategory === cat.name ? 'active' : ''}`}
                onClick={() => navigate(`/app/documents/${cat.name.toLowerCase()}`)}
              >
                <span className="cat-square" />
                <span className="side-label">{cat.name}</span>
                <span className="side-count">{cat.count}</span>
              </button>
            ))
          )}
        </div>
      </div>

      <div className="sidebar-bottom">
        <div className="storage-card">
          <div className="storage-head">
            <span className="storage-title">
              <Cloud size={13} /> Storage
            </span>
          </div>
          <div className="progress">
            <span
              style={{
                width: team ? '68%' : `${storageLimit ? Math.min(100, Math.round((storageUsed / storageLimit) * 100)) : 0}%`,
              }}
            />
          </div>
          <div className="storage-meta">
            {team
              ? '68 GB of 100 GB used'
              : `${storageLabel(storageUsed)} of ${formatBytes(storageLimit)} used`}
          </div>
        </div>
        <NavLink to="/app/security" className={({ isActive }) => `side-item ${isActive ? 'active' : ''}`}>
          <Shield size={15} strokeWidth={1.7} />
          <span className="side-label">Security</span>
        </NavLink>
        {!team && (
          <NavLink
            to="/app/settings/profile"
            className={({ isActive }) => `side-item ${isActive ? 'active' : ''}`}
          >
            <Settings size={15} strokeWidth={1.7} />
            <span className="side-label">Settings</span>
          </NavLink>
        )}
      </div>
    </aside>
  )
}

export function Topbar({ variant = 'app' }) {
  const { openSearch } = useUI()
  const navigate = useNavigate()
  const { user, signOut } = useSession()
  const [menu, setMenu] = useState(false)
  const wrap = useRef(null)

  useEffect(() => {
    function onDoc(e) {
      if (wrap.current && !wrap.current.contains(e.target)) setMenu(false)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  useEffect(() => {
    function onKey(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openSearch])

  return (
    <header className="topbar">
      <button className="search-trigger" onClick={openSearch}>
        <Search size={14} />
        <span>{variant === 'admin' ? 'Search users, workspaces, invoices…' : 'Search documents, OCR text, tags…'}</span>
        <kbd>
          <span>⌘</span>K
        </kbd>
      </button>

      {variant === 'admin' ? (
        <div className="topbar-actions">
          <div className="topbar-meta">
            <span className="dot" style={{ background: 'var(--green)' }} /> All systems operational
          </div>
          <button className="avatar" onClick={() => navigate('/app/dashboard')}>
            {initials(user)}
          </button>
        </div>
      ) : (
        <div className="topbar-actions">
          <button className="icon-btn bell" onClick={() => navigate('/app/notifications')} aria-label="Notifications">
            <Bell size={15} strokeWidth={1.7} />
            <span className="bell-dot" />
          </button>
          <button className="btn btn-primary upload-btn" onClick={() => navigate('/app/upload')}>
            <Plus size={14} /> Upload document
          </button>
          <div className="avatar-wrap" ref={wrap}>
            <button className="avatar" onClick={() => setMenu((v) => !v)}>
              {initials(user)}
            </button>
            {menu && (
              <div className="profile-menu fade-up">
                <div className="profile-head">
                  <span className="avatar">{initials(user)}</span>
                  <div>
                    <strong>{user?.name || 'Your account'}</strong>
                    <span>{user?.email || ''}</span>
                  </div>
                </div>
                <button onClick={() => { navigate('/app/settings/profile'); setMenu(false) }}>
                  <Settings size={13} /> Account settings
                </button>
                <button onClick={() => { navigate('/app/security'); setMenu(false) }}>
                  <Shield size={13} /> Security &amp; sessions
                </button>
                <button onClick={() => { navigate('/app/team'); setMenu(false) }}>
                  <Users size={13} /> Team
                </button>
                <div className="menu-sep" />
                <button
                  onClick={async () => {
                    setMenu(false)
                    await signOut()
                    navigate('/login', { replace: true })
                  }}
                  className="danger"
                >
                  Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}

export default function AppShell({ children, vault = 'personal', topbar = true, variant = 'app' }) {
  const { pathname } = useLocation()

  return (
    <div className="app-shell">
      <Sidebar vault={vault} />
      <div className="app-main">
        {topbar && <Topbar variant={variant} />}
        <main className="app-content">
          <div className="motion-page" key={pathname}>
            {children}
          </div>
        </main>
      </div>
    </div>
  )
}
