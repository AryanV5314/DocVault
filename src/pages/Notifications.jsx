import { useState } from 'react'
import {
  AlertTriangle,
  Clock,
  Eye,
  Link2,
  ScanText,
  Shield,
  Check,
  SlidersHorizontal,
  Moon,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { notifications as seed } from '../data'
import { useUI } from '../ui'

const iconMap = { alert: AlertTriangle, clock: Clock, eye: Eye, link: Link2, scan: ScanText, shield: Shield }

const categories = [
  { label: 'All', count: '5 new', dot: null },
  { label: 'Expiry', count: 2, dot: 'amber' },
  { label: 'Share access', count: 2, dot: 'dark' },
  { label: 'Security alerts', count: 1, dot: 'red' },
  { label: 'System', count: 0, dot: 'green' },
]

const prefRows = [
  { name: 'Expiry reminders', sub: '30, 15 and 7 days before', def: [true, true, true] },
  { name: 'Share access', sub: 'When a link or code is used', def: [false, true, true] },
  { name: 'Security alerts', sub: 'New devices, failed logins', def: [false, false, false] },
  { name: 'System', sub: 'OCR done, storage nearly full', def: [false, false, true] },
]

export default function Notifications() {
  const { notify } = useUI()
  const [filter, setFilter] = useState('All')
  const [read, setRead] = useState(false)
  const [prefs, setPrefs] = useState(prefRows.map((r) => r.def))

  const items = seed.filter((n) => {
    if (filter === 'All' || filter === 'Unread') return true
    if (filter === 'Expiry') return n.icon === 'clock'
    if (filter === 'Share access') return n.icon === 'eye' || n.icon === 'link'
    if (filter === 'Security alerts') return n.icon === 'alert'
    if (filter === 'System') return n.icon === 'scan' || n.icon === 'shield'
    return true
  })

  let lastGroup = ''

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub">5 unread · alerts about expiries, shared links and your account.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-white" onClick={() => { setRead(true); notify('All notifications marked read') }}>
            <Check size={14} /> Mark all read
          </button>
          <button className="btn btn-white" onClick={() => notify('Notification preferences saved')}>
            <SlidersHorizontal size={14} /> Preferences
          </button>
        </div>
      </div>

      <div className="notif-layout">
        <aside className="panel notif-filters">
          <button
            className={`notif-filter ${filter === 'All' ? 'active' : ''}`}
            onClick={() => setFilter('All')}
          >
            <span>All</span>
            <span className="filter-badge">5 new</span>
          </button>
          <button
            className={`notif-filter ${filter === 'Unread' ? 'active' : ''}`}
            onClick={() => setFilter('Unread')}
          >
            <span>Unread</span>
            <span className="count">5</span>
          </button>
          <div className="divider" style={{ margin: '12px 0' }} />
          {categories.slice(1).map((c) => (
            <button
              key={c.label}
              className={`notif-filter ${filter === c.label ? 'active' : ''}`}
              onClick={() => setFilter(c.label)}
            >
              <span className="notif-cat">
                <span className="dot" style={{ background: c.dot === 'dark' ? 'var(--ink)' : `var(--${c.dot})` }} />
                {c.label}
              </span>
              <span className="count">{c.count}</span>
            </button>
          ))}
        </aside>

        <section className="panel notif-feed">
          {items.map((n, i) => {
            const Icon = iconMap[n.icon]
            const showGroup = n.group !== lastGroup
            lastGroup = n.group
            return (
              <div key={i}>
                {showGroup && <div className="notif-group eyebrow">{n.group}</div>}
                <article className="notif-item">
                  {!read && n.urgent && <span className="unread-dot" />}
                  <span className={`notif-icon ${n.tone}`}>
                    <Icon size={16} strokeWidth={1.7} />
                  </span>
                  <div className="notif-copy">
                    <div className="notif-title-row">
                      <strong>{n.title}</strong>
                      <span className="notif-time">{n.time}</span>
                    </div>
                    <p>{n.body}</p>
                    {n.actions.length > 0 && (
                      <div className="notif-actions">
                        {n.actions.map((a, idx) => (
                          <button
                            key={a}
                            className={idx === 0 ? 'accent' : ''}
                            onClick={() => {
                              if (a.startsWith('Manage link')) window.location.href = '/app/shared'
                              else if (a.startsWith('Open')) window.location.href = '/app/expiry'
                              else notify(`${a} — done`)
                            }}
                          >
                            {a}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              </div>
            )
          })}
          {items.length === 0 && (
            <div className="notif-empty">
              <Check size={20} />
              <strong>You’re all caught up.</strong>
              <span>New alerts will appear here.</span>
            </div>
          )}
        </section>

        <aside className="panel notif-prefs">
          <div className="panel-head">
            <span className="panel-title">Notification preferences</span>
          </div>
          <div className="prefs-table">
            <div className="prefs-head">
              <span>TYPE</span>
              <span>EMAIL</span>
              <span>PUSH</span>
              <span>IN-APP</span>
            </div>
            {prefRows.map((row, ri) => (
              <div className="prefs-row" key={row.name}>
                <div className="prefs-name">
                  <strong>{row.name}</strong>
                  <small>{row.sub}</small>
                </div>
                {prefs[ri].map((on, ci) => (
                  <button
                    key={ci}
                    className={`switch sm ${on ? 'on' : ''}`}
                    onClick={() =>
                      setPrefs((p) => p.map((r, i) => (i === ri ? r.map((v, j) => (j === ci ? !v : v)) : r)))
                    }
                    aria-label={`${row.name} channel ${ci + 1}`}
                  />
                ))}
              </div>
            ))}
          </div>

          <div className="quiet-box">
            <div>
              <Moon size={15} />
              <div>
                <strong>Quiet hours</strong>
                <p>10:00 pm – 7:00 am IST · security alerts still come through</p>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </AppShell>
  )
}
