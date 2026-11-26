import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Check,
  Clock,
  Eye,
  Moon,
  Shield,
  SlidersHorizontal,
  Users,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { notificationsApi } from '../lib/notificationsApi'
import { relativeTime } from '../lib/format'
import { useUI } from '../ui'

const iconMap = {
  team_invite: Users,
  expiry: Clock,
  share: Eye,
  security: Shield,
  system: SlidersHorizontal,
}

const toneMap = {
  team_invite: 'dark',
  expiry: 'amber',
  share: 'dark',
  security: 'red',
  system: '',
}

const prefRows = [
  { name: 'Expiry reminders', sub: '30, 15 and 7 days before', def: [true, true, true] },
  { name: 'Team invitations', sub: 'Invites and new team members', def: [false, false, true] },
  { name: 'Share access', sub: 'When a link or code is used', def: [false, true, true] },
  { name: 'Security alerts', sub: 'New devices, failed logins', def: [false, false, false] },
]

function dayGroup(value) {
  if (!value) return 'Earlier'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Earlier'
  const now = new Date()
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const then = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const days = Math.round((start - then) / 86400000)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  return 'Earlier'
}

export default function Notifications() {
  const { notify } = useUI()
  const navigate = useNavigate()
  const [items, setItems] = useState([])
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [prefs, setPrefs] = useState(prefRows.map((row) => row.def))

  useEffect(() => {
    let active = true
    notificationsApi
      .list()
      .then((data) => {
        if (!active) return
        setItems(Array.isArray(data?.items) ? data.items : [])
        setUnread(Number(data?.unread) || 0)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load your notifications.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const counts = useMemo(() => {
    const teamInvites = items.filter((item) => item.kind === 'team_invite').length
    const security = items.filter((item) => item.kind === 'security').length
    return {
      All: items.length,
      Unread: unread,
      'Team invitations': teamInvites,
      Security: security,
      System: items.length - teamInvites - security,
    }
  }, [items, unread])

  const categories = [
    { label: 'All', dot: null },
    { label: 'Team invitations', dot: 'dark' },
    { label: 'Security', dot: 'red' },
    { label: 'System', dot: 'green' },
  ]

  const visible = items.filter((item) => {
    if (filter === 'All') return true
    if (filter === 'Unread') return !item.is_read
    if (filter === 'Team invitations') return item.kind === 'team_invite'
    if (filter === 'Security') return item.kind === 'security'
    return item.kind !== 'team_invite' && item.kind !== 'security'
  })

  async function markAllRead() {
    try {
      await notificationsApi.markAllRead()
      setItems((rows) => rows.map((row) => ({ ...row, is_read: true })))
      setUnread(0)
      notify('All notifications marked read')
    } catch (err) {
      notify(err.message || 'Could not mark notifications read.')
    }
  }

  async function openItem(item) {
    if (!item.is_read) {
      setItems((rows) =>
        rows.map((row) => (row.id === item.id ? { ...row, is_read: true } : row)),
      )
      setUnread((value) => Math.max(0, value - 1))
      notificationsApi.markRead(item.id).catch(() => {})
    }
    if (item.link_url) navigate(item.link_url)
  }

  let lastGroup = ''

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-sub">
            {loading
              ? 'Loading your notifications…'
              : `${unread} unread · team invitations and account alerts.`}
          </p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-white"
            onClick={markAllRead}
            disabled={unread === 0}
          >
            <Check size={14} /> Mark all read
          </button>
          <button
            className="btn btn-white"
            onClick={() => notify('Notification preferences saved')}
          >
            <SlidersHorizontal size={14} /> Preferences
          </button>
        </div>
      </div>

      <div className="notif-layout">
        <aside className="panel notif-filters">
          {categories.map((category, index) => (
            <div key={category.label}>
              {index === 1 && <div className="divider" style={{ margin: '12px 0' }} />}
              <button
                className={`notif-filter ${filter === category.label ? 'active' : ''}`}
                onClick={() => setFilter(category.label)}
              >
                <span className="notif-cat">
                  {category.dot && (
                    <span
                      className="dot"
                      style={{
                        background: category.dot === 'dark' ? 'var(--ink)' : `var(--${category.dot})`,
                      }}
                    />
                  )}
                  {category.label}
                </span>
                <span className="count">{counts[category.label] || 0}</span>
              </button>
            </div>
          ))}
        </aside>

        <section className="panel notif-feed">
          {loading && <p className="empty-note">Loading notifications…</p>}
          {!loading && error && (
            <div className="notif-empty">
              <Shield size={20} />
              <strong>{error}</strong>
              <span>Refresh the page to try again.</span>
            </div>
          )}
          {!loading &&
            !error &&
            visible.map((item) => {
              const Icon = iconMap[item.kind] || SlidersHorizontal
              const group = dayGroup(item.created_at)
              const showGroup = group !== lastGroup
              lastGroup = group
              return (
                <div key={item.id}>
                  {showGroup && <div className="notif-group eyebrow">{group}</div>}
                  <article className={`notif-item ${item.is_read ? '' : 'unread'}`}>
                    {!item.is_read && <span className="unread-dot" />}
                    <span className={`notif-icon ${toneMap[item.kind] || ''}`}>
                      <Icon size={16} strokeWidth={1.7} />
                    </span>
                    <div className="notif-copy">
                      <div className="notif-title-row">
                        <strong>{item.title}</strong>
                        <span className="notif-time">{relativeTime(item.created_at)}</span>
                      </div>
                      {item.body && <p>{item.body}</p>}
                      {item.link_url && (
                        <div className="notif-actions">
                          <button className="accent" onClick={() => openItem(item)}>
                            Open
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                </div>
              )
            })}
          {!loading && !error && visible.length === 0 && (
            <div className="notif-empty">
              <Check size={20} />
              <strong>You’re all caught up.</strong>
              <span>Team invitations and account alerts will appear here.</span>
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
                      setPrefs((current) =>
                        current.map((values, rowIndex) =>
                          rowIndex === ri
                            ? values.map((value, column) => (column === ci ? !value : value))
                            : values,
                        ),
                      )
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
