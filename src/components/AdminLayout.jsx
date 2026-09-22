import { Link, NavLink, useLocation } from 'react-router-dom'
import {
  LayoutGrid,
  Users,
  Cloud,
  Activity,
  CreditCard,
  History,
  KeyRound,
  Settings,
  Search,
} from 'lucide-react'
import { useUI } from '../ui'

const nav = [
  { label: 'Overview', to: '/admin', icon: LayoutGrid, end: true },
  { label: 'Users', to: '/admin/users', icon: Users, count: '12,408' },
  { label: 'Storage', to: '/admin/storage', icon: Cloud },
  { label: 'System health', to: '/admin/system-health', icon: Activity },
  { label: 'Plans & billing', to: '/admin/billing', icon: CreditCard },
  { label: 'Audit trail', to: '/admin/audit', icon: History },
  { label: 'Access & roles', to: '/admin/access', icon: KeyRound },
  { label: 'Settings', to: '/admin/settings', icon: Settings },
]

export default function AdminLayout({ title, subtitle, actions, children }) {
  const { openSearch } = useUI()
  const { pathname } = useLocation()

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <Link to="/" className="logo logo-md logo-on-dark">
            <span className="logo-mark"><span className="logo-ring" /></span>
            <span className="logo-text">DocVault</span>
          </Link>
          <span className="admin-badge">ADMIN CONSOLE</span>
        </div>

        <nav className="admin-nav">
          {nav.map(({ label, to, icon: Icon, count, end }) => (
            <NavLink
              key={label}
              to={to}
              end={end}
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={15} strokeWidth={1.7} />
              <span>{label}</span>
              {count && <em>{count}</em>}
            </NavLink>
          ))}
        </nav>

        <div className="admin-status">
          <span className="status-line"><span className="dot" style={{ background: '#4fc48b' }} /> All systems operational</span>
          <p>Production · ap-south-1<br />Last check 12:48 IST</p>
        </div>
      </aside>

      <div className="admin-main">
        <header className="topbar admin-topbar">
          <button className="search-trigger" onClick={openSearch}>
            <Search size={14} />
            <span>Search users, workspaces, invoices…</span>
            <kbd><span>⌘</span>K</kbd>
          </button>
          <div className="topbar-actions">
            <span className="admin-session">ADMIN / SUPER ADMIN</span>
            <Link to="/app/dashboard" className="avatar">AV</Link>
          </div>
        </header>

        <main className="admin-content">
          <div className="page-head">
            <div>
              {title !== 'Overview' && <span className="eyebrow admin-crumb">ADMINISTRATION / {title.toUpperCase()}</span>}
              <h1 className="page-title">{title}</h1>
              <p className="page-sub">{subtitle}</p>
            </div>
            {actions && <div className="page-actions">{actions}</div>}
          </div>

          <div className="motion-page" key={pathname}>
            {children}
          </div>

          <div className="admin-foot">
            <span>DOCVAULT ADMIN CONSOLE · INTERNAL USE ONLY</span>
            <span>03 NOV 2026 · IST</span>
          </div>
        </main>
      </div>
    </div>
  )
}
