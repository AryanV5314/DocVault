import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ShieldCheck,
  Lock,
  Laptop,
  Download,
  Monitor,
  Smartphone,
  Trash2,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { auditEvents } from '../data'
import { useUI } from '../ui'

const trashSeed = [
  { name: 'Old Rental Agreement 2024.pdf', meta: 'Deleted 2 days ago · 1.2 MB', left: '28 days left' },
  { name: 'Scan_0213.jpg', meta: 'Deleted 24 days ago · 3.4 MB', left: '6 days left' },
  { name: 'Duplicate — PAN Card (1).jpg', meta: 'Deleted 29 days ago · 0.8 MB', left: 'Purges tomorrow' },
]

const filters = ['All events', 'Sign-ins', 'Shares', 'Downloads', 'Deletions']

export default function Security() {
  const { notify } = useUI()
  const [twofa, setTwofa] = useState(false)
  const [blockDownloads, setBlockDownloads] = useState(true)
  const [auditFilter, setAuditFilter] = useState('All events')
  const [trash, setTrash] = useState(trashSeed)

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Security &amp; compliance</h1>
          <p className="page-sub">Your vault is protected. One thing to review: a new sign-in from Pune today.</p>
        </div>
        <div className="page-actions">
          <Link to="/app/settings/security/password" className="btn btn-primary">
            <Lock size={14} /> Change password
          </Link>
          <button className="btn btn-white" onClick={() => notify('Audit log exported as CSV')}>
            <Download size={14} /> Export audit log
          </button>
        </div>
      </div>

      <div className="sec-stats">
        <div className="stat-card sec-stat">
          <span className="sec-label"><ShieldCheck size={13} /> TWO-FACTOR</span>
          <div className="stat-value small-value">On</div>
          <div className="stat-foot">Authenticator app · 8 backup codes left</div>
        </div>
        <div className="stat-card sec-stat">
          <span className="sec-label"><Lock size={13} /> ENCRYPTION</span>
          <div className="stat-value small-value">AES-256</div>
          <div className="stat-foot">At rest · TLS 1.3 in transit</div>
        </div>
        <div className="stat-card sec-stat">
          <span className="sec-label"><Laptop size={13} /> ACTIVE SESSIONS</span>
          <div className="stat-value small-value">3</div>
          <div className="stat-foot">1 new today · review below</div>
        </div>
        <div className="stat-card sec-stat">
          <span className="sec-label"><Download size={13} /> LAST AUDIT EXPORT</span>
          <div className="stat-value small-value">12 Oct</div>
          <div className="stat-foot">CSV · 1,284 events</div>
        </div>
      </div>

      <div className="security-layout">
        <div className="security-left">
          <section className="panel sessions-panel">
            <div className="panel-head">
              <span className="panel-title">Active sessions &amp; devices</span>
              <button className="link-accent" onClick={() => notify('Signed out of all other devices')}>
                Sign out everywhere else
              </button>
            </div>
            <div className="session-row">
              <span className="session-icon"><Monitor size={16} /></span>
              <div className="session-copy">
                <strong>MacBook Air · Chrome <span className="pill green this-device">This device</span></strong>
                <small>Ahmedabad, Gujarat · active now</small>
              </div>
            </div>
            <div className="session-row">
              <span className="session-icon"><Smartphone size={16} /></span>
              <div className="session-copy">
                <strong>iPhone 15 · DocVault app</strong>
                <small>Ahmedabad, Gujarat · 3 hours ago</small>
              </div>
              <button className="revoke-link" onClick={() => notify('iPhone session revoked')}>Revoke</button>
            </div>
            <div className="session-row flagged">
              <span className="session-icon"><Laptop size={16} /></span>
              <div className="session-copy">
                <strong>Windows PC · Chrome <span className="new-badge">New</span></strong>
                <small>Pune, Maharashtra · today 09:12 · not confirmed</small>
              </div>
              <button className="revoke-link" onClick={() => notify('Session revoked')}>Revoke</button>
            </div>
          </section>

          <section className="panel audit-panel">
            <div className="panel-head">
              <span className="panel-title">Audit log</span>
              <button className="link-accent" onClick={() => notify('Audit log exported as CSV')}>Export CSV</button>
            </div>
            <div className="audit-toolbar">
              <div className="audit-filters">
                {filters.map((f) => (
                  <button
                    key={f}
                    className={auditFilter === f ? 'active' : ''}
                    onClick={() => setAuditFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <button className="select-btn" onClick={() => notify('Date range: last 30 days')}>Last 30 days <span className="caret">⌄</span></button>
            </div>
            <div className="audit-table">
              <div className="audit-head">
                <span>TIME</span>
                <span>EVENT</span>
                <span>IP · LOCATION</span>
                <span>RESULT</span>
              </div>
              {auditEvents.map((e, i) => (
                <div className="audit-row" key={i}>
                  <span className="audit-time">{e.time}</span>
                  <span className="audit-event">
                    <strong>{e.main}</strong> {e.rest}
                  </span>
                  <span className="audit-ip">{e.ip}</span>
                  <span>
                    <span className={`pill ${e.result === 'Denied' ? 'red' : e.result === 'Flagged' ? 'amber' : e.result === 'Allowed' || e.result === 'Success' ? 'green' : 'gray'}`}>
                      {e.result}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="security-right">
          <section className="panel policy-panel">
            <div className="panel-head">
              <span className="panel-title">Access &amp; retention policies</span>
            </div>
            <div className="policy-row">
              <div>
                <strong>Require 2FA to open shared links</strong>
                <small>Recipients confirm with an email code</small>
              </div>
              <button className={`switch ${twofa ? 'on' : ''}`} onClick={() => setTwofa((v) => !v)} aria-label="Require 2FA" />
            </div>
            <div className="policy-row">
              <div>
                <strong>Block downloads from new devices</strong>
                <small>For the first 24 hours</small>
              </div>
              <button className={`switch ${blockDownloads ? 'on' : ''}`} onClick={() => setBlockDownloads((v) => !v)} aria-label="Block downloads" />
            </div>
            <div className="policy-row">
              <div>
                <strong>Auto-sign-out after inactivity</strong>
                <small>Applies to the web app</small>
              </div>
              <span className="select-wrap mini">
                <select defaultValue="30 min">
                  <option>15 min</option>
                  <option>30 min</option>
                  <option>1 hour</option>
                </select>
              </span>
            </div>
            <div className="policy-row">
              <div>
                <strong>Keep deleted documents</strong>
                <small>Then purge permanently</small>
              </div>
              <span className="select-wrap mini">
                <select defaultValue="30 days">
                  <option>7 days</option>
                  <option>30 days</option>
                  <option>90 days</option>
                </select>
              </span>
            </div>
            <div className="policy-row">
              <div>
                <strong>Keep version history</strong>
                <small>Older versions are removed</small>
              </div>
              <span className="select-wrap mini">
                <select defaultValue="12 months">
                  <option>3 months</option>
                  <option>12 months</option>
                  <option>Forever</option>
                </select>
              </span>
            </div>
          </section>

          <section className="panel trash-panel">
            <div className="panel-head">
              <span className="panel-title">Trash · {trash.length} items</span>
              <button className="link-accent" onClick={() => { setTrash([]); notify('Trash emptied') }}>Empty trash</button>
            </div>
            {trash.map((t) => (
              <div className="trash-row" key={t.name}>
                <span className="session-icon"><Trash2 size={15} /></span>
                <div className="trash-copy">
                  <strong>{t.name}</strong>
                  <small>{t.meta}</small>
                </div>
                <div className="trash-right">
                  <span className={`trash-left ${t.left === 'Purges tomorrow' ? 'urgent' : ''}`}>{t.left}</span>
                  <button
                    className="link-accent"
                    onClick={() => {
                      setTrash((list) => list.filter((x) => x.name !== t.name))
                      notify('Document restored')
                    }}
                  >
                    Restore
                  </button>
                </div>
              </div>
            ))}
            {trash.length === 0 && <p className="empty-note">Trash is empty.</p>}
          </section>
        </aside>
      </div>
    </AppShell>
  )
}
