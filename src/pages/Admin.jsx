import { Download } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { adminUsers } from '../data'
import { useUI } from '../ui'

const storageBars = [
  { m: 'Dec', dark: 6, orange: 5 },
  { m: 'Jan', dark: 8, orange: 6 },
  { m: 'Feb', dark: 10, orange: 7 },
  { m: 'Mar', dark: 11, orange: 9 },
  { m: 'Apr', dark: 13, orange: 10 },
  { m: 'May', dark: 15, orange: 11 },
  { m: 'Jun', dark: 16, orange: 13 },
  { m: 'Jul', dark: 18, orange: 14 },
  { m: 'Aug', dark: 20, orange: 15 },
  { m: 'Sep', dark: 24, orange: 16 },
  { m: 'Oct', dark: 27, orange: 18 },
  { m: 'Nov', dark: 30, orange: 19 },
]

const heat = [
  [2, 2, 3, 2, 3, 2, 1, 3, 2, 2, 1, 0],
  [2, 2, 3, 2, 2, 2, 2, 2, 2, 3, 1, 0],
  [2, 1, 2, 2, 2, 1, 2, 2, 2, 2, 2, 0],
  [1, 2, 2, 3, 2, 2, 1, 2, 2, 3, 2, 0],
  [3, 2, 3, 2, 3, 2, 3, 2, 2, 3, 2, 0],
  [2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1],
  [1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0],
]

const health = [
  { label: 'API', value: '99.99% · 118 ms', tone: 'green' },
  { label: 'OCR workers', value: '99.2% · queue 42 s', tone: 'amber' },
  { label: 'Object storage', value: '100% · 61 ms', tone: 'green' },
  { label: 'Search index', value: '99.98% · 74 ms', tone: 'green' },
  { label: 'Notifications', value: '99.95% · 1.2 s', tone: 'green' },
  { label: 'Backups', value: 'Last run 02:00 · OK', tone: 'green' },
]

const plans = [
  { name: 'Free', meta: '9,102 workspaces', revenue: '₹0', pct: 85 },
  { name: 'Plus', meta: '894 workspaces · ₹199/mo', revenue: '₹1.78L', pct: 32 },
  { name: 'Team', meta: '232 workspaces · ₹799/mo', revenue: '₹1.85L', pct: 12, orange: true },
  { name: 'Enterprise', meta: '9 contracts · custom', revenue: '₹3.21L', pct: 4 },
]

export default function Admin() {
  const { notify } = useUI()

  return (
    <AdminLayout
      title="Overview"
      subtitle="Platform activity for the last 30 days · all regions"
      actions={
        <button className="btn btn-white" onClick={() => notify('Report exported')}>
          <Download size={14} /> Export report
        </button>
      }
    >
      <div className="stat-grid admin-stats">
        <div className="stat-card">
          <div className="stat-label">ACTIVE USERS</div>
          <div className="stat-value">8,214</div>
          <div className="stat-foot"><span className="up">+6.2%</span> vs previous 30 days</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">DOCUMENTS STORED</div>
          <div className="stat-value">1.42M</div>
          <div className="stat-foot"><span className="up">+48.1k</span> uploaded this month</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">OCR SUCCESS RATE</div>
          <div className="stat-value">97.4%</div>
          <div className="stat-foot"><span className="up">+0.6 pt</span> · median 3.8 s per page</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">MONTHLY REVENUE</div>
          <div className="stat-value">₹6.84L</div>
          <div className="stat-foot"><span className="up">+9.3%</span> · 1,126 paid workspaces</div>
        </div>
      </div>

      <div className="admin-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <span className="panel-title">Storage used (TB)</span>
            <button className="link-accent" onClick={() => notify('Storage grouped by plan')}>By plan</button>
          </div>
          <div className="bar-chart">
            <div className="y-axis">
              <span>60</span>
              <span>40</span>
              <span>20</span>
              <span>0</span>
            </div>
            <div className="bars">
              {storageBars.map((b) => (
                <div className="bar-col" key={b.m}>
                  <div className="bar-stack" style={{ height: `${((b.dark + b.orange) / 60) * 100}%` }}>
                    <span className="bar-dark" style={{ height: `${(b.dark / (b.dark + b.orange)) * 100}%` }} />
                    <span className="bar-orange" style={{ height: `${(b.orange / (b.dark + b.orange)) * 100}%` }} />
                  </div>
                  <span className="bar-label">{b.m}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="chart-legend">
            <span><i className="legend-sq dark" /> Free and Plus</span>
            <span><i className="legend-sq orange" /> Team</span>
            <em>Now 47.8 TB of 60 TB provisioned</em>
          </div>
        </section>

        <section className="panel heat-panel">
          <div className="panel-head">
            <span className="panel-title">Upload activity by hour (IST)</span>
          </div>
          <div className="heatmap">
            {['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'].map((day, ri) => (
              <div className="heat-row" key={day}>
                <span className="heat-day">{day}</span>
                {heat[ri].map((v, ci) => (
                  <span key={ci} className={`heat-cell h${v}`} />
                ))}
              </div>
            ))}
            <div className="heat-axis">
              <span />
              {['0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20', '22'].map((h) => (
                <span key={h}>{h}</span>
              ))}
            </div>
          </div>
          <div className="heat-legend">
            <span>LESS</span>
            {[0, 1, 2, 3].map((v) => <i key={v} className={`heat-cell h${v}`} />)}
            <span>MORE · peak Tue–Thu, 10:00–12:00</span>
          </div>
        </section>

        <section className="panel health-panel">
          <div className="panel-head">
            <span className="panel-title">System health</span>
          </div>
          {health.map((h) => (
            <div className="health-row" key={h.label}>
              <span className={`dot ${h.tone}`} />
              <span className="health-label">{h.label}</span>
              <span className="health-value">{h.value}</span>
            </div>
          ))}
        </section>
      </div>

      <div className="admin-bottom">
        <section className="panel admin-users">
          <div className="panel-head">
            <span className="panel-title">Users needing attention</span>
            <button className="link-accent" onClick={() => notify('Opened user management')}>Open user management</button>
          </div>
          <div className="admin-users-table">
            <div className="admin-users-head">
              <span>USER</span>
              <span>PLAN</span>
              <span>STORAGE</span>
              <span>DOCS</span>
              <span>LAST ACTIVE</span>
              <span />
            </div>
            {adminUsers.map((u) => (
              <div className="admin-user-row" key={u.email}>
                <div className="admin-user-id">
                  <span className={`avatar small ${u.color}`}>{u.initials}</span>
                  <div>
                    <strong>{u.name}</strong>
                    <small>{u.email}</small>
                  </div>
                </div>
                <span><span className={`plan-chip ${u.plan.toLowerCase()}`}>{u.plan}</span></span>
                <span className="wrap-text">{u.storage}</span>
                <span>{u.docs}</span>
                <span className={`wrap-text ${u.active.includes('failed') ? 'red-text' : ''}`}>{u.active}</span>
                <button className="link-accent" onClick={() => notify(`${u.action} · ${u.name}`)}>{u.action}</button>
              </div>
            ))}
          </div>
        </section>

        <section className="panel admin-plans">
          <div className="panel-head">
            <span className="panel-title">Plans</span>
            <button className="link-accent" onClick={() => notify('Plan editor opened')}>Edit plans</button>
          </div>
          {plans.map((p) => (
            <div className="admin-plan-row" key={p.name}>
              <div className="plan-row-copy">
                <strong>{p.name}</strong>
                <small>{p.meta}</small>
              </div>
              <div className="plan-bar">
                <span className={p.orange ? 'orange' : ''} style={{ width: `${p.pct}%` }} />
              </div>
              <span className="plan-revenue">{p.revenue}</span>
            </div>
          ))}
        </section>
      </div>
    </AdminLayout>
  )
}
