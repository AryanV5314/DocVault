import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { useUI } from '../ui'

const events = [
  { time: '03 Nov · 12:47', actor: 'Aryan Vaishnani', event: 'Admin session login', resource: 'admin-console', ip: '103.84.21.16', outcome: 'Success' },
  { time: '03 Nov · 12:42', actor: 'Ritu Mehta', event: 'Document downloaded', resource: 'DOC-84A21', ip: '49.36.118.20', outcome: 'Success' },
  { time: '03 Nov · 12:38', actor: 'Unknown session', event: 'Failed sign-in', resource: 'account / nirav', ip: '185.220.101.4', outcome: 'Denied' },
  { time: '03 Nov · 12:31', actor: 'Billing service', event: 'Payment retry', resource: 'INV-11082', ip: 'internal', outcome: 'Success' },
  { time: '03 Nov · 11:59', actor: 'Admin: M. Shah', event: 'User access suspended', resource: 'USR-01842', ip: '103.84.21.19', outcome: 'Review' },
]

const outcomeTone = { Success: 'green', Denied: 'red', Review: 'amber' }

export default function AdminAudit() {
  const { notify } = useUI()

  return (
    <AdminLayout
      title="Audit trail"
      subtitle="Search append-only security and administrator events."
      actions={
        <>
          <button className="btn btn-white" onClick={() => notify('Audit report exported')}>
            <Download size={14} /> Export report
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add audit event opened')}>
            <Plus size={14} /> Add new
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">EVENTS TODAY</div>
          <div className="stat-value">18,492</div>
          <div className="stat-foot">All services</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">ADMIN ACTIONS</div>
          <div className="stat-value">126</div>
          <div className="stat-foot">8 administrators</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">SECURITY ALERTS</div>
          <div className="stat-value">12</div>
          <div className="stat-foot amber-text">3 need review</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">LOG RETENTION</div>
          <div className="stat-value">365 days</div>
          <div className="stat-foot">Immutable archive</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input placeholder="Search audit trail…" />
          </label>
          <button className="btn btn-white" onClick={() => notify('Filters opened')}>
            <SlidersHorizontal size={13} /> Filters
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add audit event opened')}>
            <Plus size={14} /> Add new
          </button>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-audit-cols">
            <span>TIMESTAMP (IST)</span>
            <span>ACTOR</span>
            <span>EVENT</span>
            <span>RESOURCE</span>
            <span>IP ADDRESS</span>
            <span>OUTCOME</span>
          </div>
          {events.map((e) => (
            <div className="admin-table-row admin-audit-cols" key={e.time}>
              <strong>{e.time}</strong>
              <span>{e.actor}</span>
              <span>{e.event}</span>
              <span>{e.resource}</span>
              <span className="mono">{e.ip}</span>
              <span><span className={`pill ${outcomeTone[e.outcome]}`}>{e.outcome}</span></span>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-split">
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Security events</span>
          </div>
          <div className="admin-list-row">
            <span>Repeated failed logins</span>
            <span className="pill red">High</span>
          </div>
          <div className="admin-list-row">
            <span>New device sign-ins</span>
            <span className="pill amber">Medium</span>
          </div>
        </section>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Integrity &amp; retention</span>
          </div>
          <div className="admin-list-row">
            <span>Immutable storage</span>
            <span className="pill green">Enabled</span>
          </div>
          <div className="admin-list-row">
            <span>Daily integrity check</span>
            <span className="pill green">Passed</span>
          </div>
        </section>
      </div>
    </AdminLayout>
  )
}
