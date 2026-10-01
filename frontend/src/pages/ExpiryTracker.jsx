import { useState } from 'react'
import {
  Car,
  HeartPulse,
  Image as ImageIcon,
  FileText,
  ArrowLeft,
  ArrowRight,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { useUI } from '../ui'

const rows = [
  {
    group: 'EXPIRED',
    count: '1',
    tone: 'red',
    icon: Car,
    name: 'PUC Certificate',
    meta: 'Vehicle · PDF',
    date: '19 Oct 2026',
    sub: '15 days ago',
    chips: ['30d', '15d', '7d'],
    activeChips: 3,
    checklist: 'Checklist 0 of 3',
    progress: 0,
    action: 'Renew',
  },
  {
    group: 'NEXT 30 DAYS',
    count: '1',
    tone: 'amber',
    icon: HeartPulse,
    name: 'Health Insuranc…',
    meta: 'Medical · PDF',
    date: '28 Nov 2026',
    sub: 'in 25 days',
    chips: ['30d', '15d', '7d'],
    activeChips: 3,
    checklist: 'Checklist 1 of 4',
    progress: 25,
    action: 'Renew',
  },
  {
    group: '31–90 DAYS',
    count: '2',
    tone: 'amber',
    icon: ImageIcon,
    name: 'Passport — Ary…',
    meta: 'Identity · JPG',
    date: '14 Dec 2026',
    sub: 'in 41 days',
    chips: ['30d', '15d', '7d'],
    activeChips: 2,
    checklist: 'Checklist 2 of 5',
    progress: 40,
    action: 'Renew',
  },
  {
    group: '31–90 DAYS',
    icon: FileText,
    name: 'Rental Agreeme…',
    meta: 'Property · PDF',
    date: '31 Jan 2027',
    sub: 'in 89 days',
    chips: ['30d', '15d', '7d'],
    activeChips: 1,
    checklist: 'Not started',
    progress: 0,
    action: 'Snooze',
    mutedAction: true,
  },
  {
    group: 'LATER',
    count: '3',
    tone: 'green',
    icon: Car,
    name: 'Vehicle Insuran…',
    meta: 'Vehicle · PDF',
    date: '12 Feb 2027',
    sub: 'in 101 days',
    chips: ['30d', '15d', '7d'],
    activeChips: 3,
    checklist: 'Not started',
    progress: 0,
    action: 'Open',
    mutedAction: true,
  },
]

const week = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const days = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30]

export default function ExpiryTracker() {
  const { notify } = useUI()
  const [mode, setMode] = useState('timeline')
  const [email, setEmail] = useState(true)
  const [push, setPush] = useState(true)
  const [banner, setBanner] = useState(false)
  const [month, setMonth] = useState(10) // November 2026

  let lastGroup = ''

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Expiry tracker</h1>
          <p className="page-sub">Reminders go out at 30, 15 and 7 days before each date.</p>
        </div>
        <div className="page-actions">
          <div className="mode-toggle">
            <button className={mode === 'timeline' ? 'active' : ''} onClick={() => setMode('timeline')}>
              Timeline
            </button>
            <button className={mode === 'calendar' ? 'active' : ''} onClick={() => setMode('calendar')}>
              Calendar
            </button>
          </div>
        </div>
      </div>

      <div className="expiry-stats">
        <div className="expiry-stat expired">
          <span className="es-num red-text">1</span>
          <span>
            <strong>Expired</strong>
            <small>Renew now</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num amber-text">1</span>
          <span>
            <strong>Next 30 days</strong>
            <small>Reminders sent</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num amber-text">2</span>
          <span>
            <strong>31–90 days</strong>
            <small>Plan renewals</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num green-text">34</span>
          <span>
            <strong>Valid or no expiry</strong>
            <small>Nothing to do</small>
          </span>
        </div>
      </div>

      <div className="expiry-layout">
        <section className={`panel expiry-main ${mode === 'calendar' ? 'calendar-mode' : ''}`}>
          {mode === 'timeline' ? (
            <div className="expiry-list">
              {rows.map((row, i) => {
                const Icon = row.icon
                const showGroup = row.group !== lastGroup
                lastGroup = row.group
                return (
                  <div key={row.name}>
                    {showGroup && (
                      <div className="expiry-group">
                        <span className={`eyebrow ${row.tone}`}>{row.group}</span>
                        {row.count && <span className={`group-count ${row.tone}`}>{row.count}</span>}
                      </div>
                    )}
                    <div className="tracker-row">
                      <span className="row-doc-icon"><Icon size={15} strokeWidth={1.7} /></span>
                      <span className="tracker-doc">
                        <strong>{row.name}</strong>
                        <small>{row.meta}</small>
                      </span>
                      <span className="tracker-date">
                        <strong>{row.date}</strong>
                        <small>{row.sub}</small>
                      </span>
                      <span className="reminder-chips">
                        {row.chips.map((c, idx) => (
                          <span key={c} className={`chip-rem ${idx < row.activeChips ? 'dark' : ''}`}>{c}</span>
                        ))}
                      </span>
                      <span className="checklist">
                        <small>{row.checklist}</small>
                        <span className="progress">
                          <span style={{ width: `${row.progress}%` }} />
                        </span>
                      </span>
                      <button
                        className={`tracker-action ${row.mutedAction ? 'muted' : ''}`}
                        onClick={() => notify(`${row.action} · ${row.name}`)}
                      >
                        {row.action}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="big-calendar">
              <div className="big-calendar-head">
                <h2 className="serif">November 2026</h2>
                <span className="muted">Expiring documents by date</span>
              </div>
              <div className="calendar-grid">
                {week.map((d) => <span className="cal-week" key={d}>{d}</span>)}
                {Array.from({ length: 6 }).map((_, i) => <span key={`pad-${i}`} />)}
                {days.map((d) => (
                  <span key={d} className={`cal-day ${d === 3 ? 'today' : ''} ${d === 28 ? 'expiry' : ''}`}>{d}</span>
                ))}
              </div>
              <div className="calendar-legend">
                <span><span className="dot" style={{ background: 'var(--ink)' }} /> Today</span>
                <span><span className="dot" style={{ background: 'var(--amber)' }} /> Expiry date</span>
              </div>
            </div>
          )}
        </section>

        <aside className="expiry-side">
          <section className="panel calendar-card">
            <div className="calendar-head">
              <h2 className="serif">
                {month === 10 ? 'November' : month === 11 ? 'December' : 'October'} 2026
              </h2>
              <div className="calendar-nav">
                <button
                  className="icon-btn"
                  onClick={() => {
                    if (month > 9) setMonth(month - 1)
                  }}
                  aria-label="Previous month"
                >
                  <ArrowLeft size={13} />
                </button>
                <button
                  className="icon-btn nav-disabled"
                  onClick={() => {
                    if (month < 11) setMonth(month + 1)
                  }}
                  aria-label="Next month"
                >
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
            <div className="calendar-grid">
              {week.map((d) => <span className="cal-week" key={d}>{d}</span>)}
              {Array.from({ length: 6 }).map((_, i) => <span key={`pad-${i}`} />)}
              {days.map((d) => (
                <span
                  key={d}
                  className={`cal-day ${month === 10 && d === 3 ? 'today' : ''} ${month === 10 && d === 28 ? 'expiry' : ''}`}
                >
                  {d}
                  {month === 10 && d === 28 && <i className="cal-dot" />}
                </span>
              ))}
            </div>
            <div className="calendar-legend">
              <span><span className="dot" style={{ background: 'var(--ink)' }} /> Today</span>
              <span><span className="dot" style={{ background: 'var(--amber)' }} /> Expiry date</span>
            </div>
          </section>

          <section className="panel reminder-settings">
            <div className="panel-head">
              <span className="panel-title">Reminder settings</span>
            </div>
            <div className="switch-row">
              <div>
                <strong>Email</strong>
                <small>aryan.vaishnani@example.com</small>
              </div>
              <button className={`switch ${email ? 'on' : ''}`} onClick={() => setEmail((v) => !v)} aria-label="Email" />
            </div>
            <div className="switch-row">
              <div>
                <strong>Push notifications</strong>
                <small>On this phone and browser</small>
              </div>
              <button className={`switch ${push ? 'on' : ''}`} onClick={() => setPush((v) => !v)} aria-label="Push" />
            </div>
            <div className="switch-row">
              <div>
                <strong>In-app banner</strong>
                <small>Shown on the dashboard</small>
              </div>
              <button className={`switch ${banner ? 'on' : ''}`} onClick={() => setBanner((v) => !v)} aria-label="In-app banner" />
            </div>
          </section>
        </aside>
      </div>
    </AppShell>
  )
}
