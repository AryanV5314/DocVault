import { useCallback, useEffect, useState } from 'react'
import { AlertCircle, Download, KeyRound, RefreshCw } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { adminApi } from '../lib/api'
import { formatBytes, formatCount, formatINR, formatNumber, relativeTime } from '../lib/format'
import { useUI } from '../ui'

const TB = 1024 ** 4
const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN']
const HOURS = ['0', '2', '4', '6', '8', '10', '12', '14', '16', '18', '20', '22']
const AVATAR_TONES = ['dark', 'brown', 'green', 'slate']

function formatTb(bytes) {
  return `${(bytes / TB).toFixed(1)} TB`
}

function formatTbAxis(value) {
  return value >= 10 ? value.toFixed(0) : value.toFixed(1)
}

function niceCeiling(value) {
  if (value <= 0) return 0
  const magnitude = 10 ** Math.floor(Math.log10(value))
  return Math.ceil(value / magnitude) * magnitude
}

function deltaLabel(delta) {
  if (delta === null || delta === undefined) return null
  const sign = delta >= 0 ? '+' : ''
  return `${sign}${delta.toFixed(1)}%`
}

export default function Admin() {
  const { notify } = useUI()
  const [adminKey, setAdminKey] = useState(
    () => localStorage.getItem('docvault.adminKey') || import.meta.env.VITE_ADMIN_API_KEY || '',
  )
  const [keyInput, setKeyInput] = useState(adminKey)
  const [connected, setConnected] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [data, setData] = useState(null)

  const load = useCallback(async (key) => {
    setLoading(true)
    setError('')
    try {
      const next = await adminApi.getPlatformOverview(key)
      setData(next)
      setConnected(true)
    } catch (err) {
      setConnected(false)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (adminKey) load(adminKey)
  }, [adminKey, load])

  function connect(event) {
    event.preventDefault()
    const nextKey = keyInput.trim()
    if (!nextKey) {
      setError('Enter the ADMIN_API_KEY configured for the admin service.')
      return
    }
    localStorage.setItem('docvault.adminKey', nextKey)
    if (nextKey === adminKey) load(nextKey)
    else setAdminKey(nextKey)
  }

  const subtitle = 'Live totals read from MySQL across users, documents, storage, billing and health.'

  if (!connected) {
    return (
      <AdminLayout title="Overview" subtitle={subtitle}>
        {loading ? (
          <section className="panel">
            <p className="panel-empty">Reading the platform database…</p>
          </section>
        ) : (
          <section className="panel content-gate">
            <div className="content-gate-icon">
              <KeyRound size={22} />
            </div>
            <span className="eyebrow">ADMIN API AUTHENTICATION</span>
            <h2 className="serif">Connect to the admin service.</h2>
            <p>
              Platform metrics are read from the database through the admin API, which is
              protected by <code>ADMIN_API_KEY</code>. Enter it to view live activity.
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

  const { kpis, storage_history: storageHistory, heatmap, health, attention_users: attentionUsers, plans } = data
  const storageTotals = storageHistory.map((point) => point.documents_bytes + point.ocr_bytes)
  const topTb = niceCeiling(Math.max(0, ...storageTotals) / TB)
  const axisTicks = [topTb, (topTb * 2) / 3, topTb / 3, 0]
  const heatCells = new Map(heatmap.map((cell) => [`${cell.weekday}-${cell.slot}`, cell.level]))
  const activeDelta = deltaLabel(kpis.active_users_delta_pct)
  const revenueDelta = deltaLabel(kpis.revenue_delta_pct)

  return (
    <AdminLayout
      title="Overview"
      subtitle={subtitle}
      actions={
        <>
          <button className="btn btn-white" onClick={() => load(adminKey)} disabled={loading}>
            <RefreshCw size={14} /> {loading ? 'Refreshing…' : 'Refresh'}
          </button>
          <button className="btn btn-white" onClick={() => notify('Report exported')}>
            <Download size={14} /> Export report
          </button>
        </>
      }
    >
      {error && (
        <div className="content-alert">
          <AlertCircle size={14} /> {error}
        </div>
      )}

      <div className="stat-grid admin-stats">
        <div className="stat-card">
          <div className="stat-label">ACTIVE USERS</div>
          <div className="stat-value">{formatCount(kpis.active_users)}</div>
          <div className="stat-foot">
            {activeDelta ? (
              <>
                <span className="up">{activeDelta}</span> vs previous 30 days
              </>
            ) : (
              'No sign-in activity to compare yet'
            )}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">DOCUMENTS STORED</div>
          <div className="stat-value">{formatCount(kpis.documents)}</div>
          <div className="stat-foot">
            <span className="up">+{formatCount(kpis.documents_this_month)}</span> uploaded this month
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">OCR SUCCESS RATE</div>
          <div className="stat-value">
            {kpis.ocr_success_rate === null ? '—' : `${kpis.ocr_success_rate.toFixed(1)}%`}
          </div>
          <div className="stat-foot">
            {kpis.ocr_scanned
              ? `${formatCount(kpis.ocr_scanned)} documents scanned`
              : 'No OCR runs recorded yet'}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">MONTHLY REVENUE</div>
          <div className="stat-value">{formatINR(kpis.monthly_revenue)}</div>
          <div className="stat-foot">
            {revenueDelta && <span className="up">{revenueDelta}</span>}
            {revenueDelta ? ' · ' : ''}
            {formatCount(kpis.paid_workspaces)} paid workspaces
          </div>
        </div>
      </div>

      <div className="admin-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <span className="panel-title">Storage used (TB)</span>
            <button className="link-accent" onClick={() => notify('Storage grouped by plan')}>By plan</button>
          </div>
          {storageHistory.length ? (
            <>
              <div className="bar-chart">
                <div className="y-axis">
                  {axisTicks.map((tick) => (
                    <span key={tick}>{formatTbAxis(tick)}</span>
                  ))}
                </div>
                <div className="bars">
                  {storageHistory.map((point) => {
                    const total = point.documents_bytes + point.ocr_bytes
                    const height = topTb ? (total / TB / topTb) * 100 : 0
                    return (
                      <div className="bar-col" key={point.month}>
                        <div className="bar-stack" style={{ height: `${height}%` }}>
                          <span
                            className="bar-dark"
                            style={{ height: total ? `${(point.documents_bytes / total) * 100}%` : '0%' }}
                          />
                          <span
                            className="bar-orange"
                            style={{ height: total ? `${(point.ocr_bytes / total) * 100}%` : '0%' }}
                          />
                        </div>
                        <span className="bar-label">{point.label}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
              <div className="chart-legend">
                <span><i className="legend-sq dark" /> Documents</span>
                <span><i className="legend-sq orange" /> OCR derivatives</span>
                <em>
                  Now {formatTb(data.storage_used_bytes)} of {formatTb(data.storage_capacity_bytes)} provisioned
                </em>
              </div>
            </>
          ) : (
            <>
              <p className="panel-empty">No monthly storage history recorded yet.</p>
              <div className="chart-legend">
                <em>
                  Now {formatTb(data.storage_used_bytes)} of {formatTb(data.storage_capacity_bytes)} provisioned
                </em>
              </div>
            </>
          )}
        </section>

        <section className="panel heat-panel">
          <div className="panel-head">
            <span className="panel-title">Upload activity by hour (IST)</span>
          </div>
          {heatmap.length ? (
            <>
              <div className="heatmap">
                {WEEKDAYS.map((day, weekday) => (
                  <div className="heat-row" key={day}>
                    <span className="heat-day">{day}</span>
                    {HOURS.map((hour, slot) => (
                      <span
                        key={hour}
                        className={`heat-cell h${heatCells.get(`${weekday}-${slot}`) ?? 0}`}
                      />
                    ))}
                  </div>
                ))}
                <div className="heat-axis">
                  <span />
                  {HOURS.map((hour) => (
                    <span key={hour}>{hour}</span>
                  ))}
                </div>
              </div>
              <div className="heat-legend">
                <span>LESS</span>
                {[0, 1, 2, 3].map((level) => <i key={level} className={`heat-cell h${level}`} />)}
                <span>MORE{data.heatmap_peak ? ` · ${data.heatmap_peak}` : ''}</span>
              </div>
            </>
          ) : (
            <p className="panel-empty">No upload activity recorded in the last seven days.</p>
          )}
        </section>

        <section className="panel health-panel">
          <div className="panel-head">
            <span className="panel-title">System health</span>
          </div>
          {health.length ? (
            health.map((row) => (
              <div className="health-row" key={row.label}>
                <span className={`dot ${row.tone}`} />
                <span className="health-label">{row.label}</span>
                <span className="health-value">{row.value}</span>
              </div>
            ))
          ) : (
            <p className="panel-empty">No health probes have reported yet.</p>
          )}
        </section>
      </div>

      <div className="admin-bottom">
        <section className="panel admin-users">
          <div className="panel-head">
            <span className="panel-title">Users needing attention</span>
            <button className="link-accent" onClick={() => notify('Opened user management')}>Open user management</button>
          </div>
          {attentionUsers.length ? (
            <div className="admin-users-table">
              <div className="admin-users-head">
                <span>USER</span>
                <span>PLAN</span>
                <span>STORAGE</span>
                <span>DOCS</span>
                <span>LAST ACTIVE</span>
                <span />
              </div>
              {attentionUsers.map((user, index) => (
                <div className="admin-user-row" key={user.id}>
                  <div className="admin-user-id">
                    <span className={`avatar small ${AVATAR_TONES[index % AVATAR_TONES.length]}`}>
                      {user.initials}
                    </span>
                    <div>
                      <strong>{user.name}</strong>
                      <small>{user.email}</small>
                    </div>
                  </div>
                  <span><span className={`plan-chip ${user.plan.toLowerCase()}`}>{user.plan}</span></span>
                  <span className="wrap-text">
                    {user.storage_limit_bytes
                      ? `${formatBytes(user.storage_used_bytes)} / ${formatBytes(user.storage_limit_bytes)}`
                      : '—'}
                  </span>
                  <span>{formatCount(user.document_count)}</span>
                  <span className={`wrap-text ${user.action === 'Suspend' ? 'red-text' : ''}`}>
                    {relativeTime(user.last_active_at)}
                    {'\n'}
                    {user.reason}
                  </span>
                  <button className="link-accent" onClick={() => notify(`${user.action} · ${user.name}`)}>
                    {user.action}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="panel-empty">No accounts need attention right now.</p>
          )}
        </section>

        <section className="panel admin-plans">
          <div className="panel-head">
            <span className="panel-title">Plans</span>
            <button className="link-accent" onClick={() => notify('Plan editor opened')}>Edit plans</button>
          </div>
          {plans.length ? (
            plans.map((plan) => (
              <div className="admin-plan-row" key={plan.key}>
                <div className="plan-row-copy">
                  <strong>{plan.name}</strong>
                  <small>
                    {formatNumber(plan.workspaces)} workspaces
                    {plan.monthly_price ? ` · ₹${formatNumber(plan.monthly_price)}/mo` : ' · free'}
                  </small>
                </div>
                <div className="plan-bar">
                  <span
                    className={plan.monthly_price ? 'orange' : ''}
                    style={{ width: `${Math.max(plan.share_pct, plan.workspaces ? 2 : 0)}%` }}
                  />
                </div>
                <span className="plan-revenue">{formatINR(plan.monthly_revenue)}</span>
              </div>
            ))
          ) : (
            <p className="panel-empty">No plans configured yet.</p>
          )}
        </section>
      </div>
    </AdminLayout>
  )
}
