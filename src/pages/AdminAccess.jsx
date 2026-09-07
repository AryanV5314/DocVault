import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { useUI } from '../ui'

const admins = [
  { name: 'Aryan Vaishnani', email: 'aryan@docvault.in', role: 'Super admin', mfa: 'Enabled', active: 'Today', status: 'Active' },
  { name: 'Mira Shah', email: 'mira.shah@docvault.in', role: 'Super admin', mfa: 'Enabled', active: 'Today', status: 'Active' },
  { name: 'Kunal Patel', email: 'kunal.patel@docvault.in', role: 'Support admin', mfa: 'Enabled', active: 'Today', status: 'Active' },
  { name: 'Nisha Joshi', email: 'nisha.joshi@docvault.in', role: 'Billing admin', mfa: 'Enabled', active: 'Yesterday', status: 'Active' },
  { name: 'Parth Desai', email: 'parth.desai@docvault.in', role: 'Operations', mfa: 'Enabled', active: '31 Oct', status: 'Invited' },
]

const roles = [
  { name: 'Super admin', copy: 'All settings, users, billing and audit data', tag: 'Full access' },
  { name: 'Support admin', copy: 'User lookup, account recovery and support actions', tag: 'Limited' },
  { name: 'Billing admin', copy: 'Plans, invoices, payments and refunds', tag: 'Limited' },
  { name: 'Operations', copy: 'System health, queues and storage metrics', tag: 'Read / operate' },
]

export default function AdminAccess() {
  const { notify } = useUI()

  return (
    <AdminLayout
      title="Access & roles"
      subtitle="Manage privileged administrators and enforce least-privilege access."
      actions={
        <>
          <button className="btn btn-white" onClick={() => notify('Access report exported')}>
            <Download size={14} /> Export report
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add administrator opened')}>
            <Plus size={14} /> Add new
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">ADMINISTRATORS</div>
          <div className="stat-value">8</div>
          <div className="stat-foot">4 role types</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">SUPER ADMINS</div>
          <div className="stat-value">2</div>
          <div className="stat-foot">Full platform access</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PENDING INVITE</div>
          <div className="stat-value">1</div>
          <div className="stat-foot">Awaiting acceptance</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">MFA COVERAGE</div>
          <div className="stat-value">100%</div>
          <div className="stat-foot green-text">Enforced</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input placeholder="Search access & roles…" />
          </label>
          <button className="btn btn-white" onClick={() => notify('Filters opened')}>
            <SlidersHorizontal size={13} /> Filters
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add administrator opened')}>
            <Plus size={14} /> Add new
          </button>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-access-cols">
            <span>ADMINISTRATOR</span>
            <span>EMAIL</span>
            <span>ROLE</span>
            <span>MFA</span>
            <span>LAST ACTIVE</span>
            <span>STATUS</span>
          </div>
          {admins.map((a) => (
            <div className="admin-table-row admin-access-cols" key={a.email}>
              <strong>{a.name}</strong>
              <span>{a.email}</span>
              <span>{a.role}</span>
              <span>{a.mfa}</span>
              <span>{a.active}</span>
              <span><span className={`pill ${a.status === 'Active' ? 'green' : 'amber'}`}>{a.status}</span></span>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <span className="panel-title">Role definitions &amp; permissions</span>
        </div>
        {roles.map((r) => (
          <div className="admin-role-row" key={r.name}>
            <div>
              <strong>{r.name}</strong>
              <p>{r.copy}</p>
            </div>
            <span className="pill gray">{r.tag}</span>
          </div>
        ))}
      </section>
    </AdminLayout>
  )
}
