import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { useUI } from '../ui'

const plans = [
  { plan: 'Free', workspaces: '9,102', price: '₹0', storage: '2 GB', members: '1', status: 'Published' },
  { plan: 'Plus', workspaces: '894', price: '₹199', storage: '100 GB', members: '1', status: 'Published' },
  { plan: 'Team', workspaces: '232', price: '₹799', storage: '500 GB', members: '10', status: 'Published' },
  { plan: 'Enterprise', workspaces: '9', price: 'Custom', storage: 'Custom', members: 'Unlimited', status: 'Published' },
]

const invoices = [
  { id: 'DV-11084 · Mehta & Co.', amount: '₹799', status: 'Paid', tone: 'green' },
  { id: 'DV-11083 · Bhatt Legal', amount: '₹799', status: 'Pending', tone: 'amber' },
  { id: 'DV-11082 · Divya Kapadia', amount: '₹199', status: 'Failed', tone: 'red' },
]

export default function AdminBilling() {
  const { notify } = useUI()

  return (
    <AdminLayout
      title="Plans & billing"
      subtitle="Manage subscription tiers, invoices, renewals and payment collection."
      actions={
        <>
          <button className="btn btn-white" onClick={() => notify('Billing report exported')}>
            <Download size={14} /> Export report
          </button>
          <button className="btn btn-primary" onClick={() => notify('Create plan opened')}>
            <Plus size={14} /> Create plan
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">MONTHLY REVENUE</div>
          <div className="stat-value">₹6.84L</div>
          <div className="stat-foot"><span className="up">+9.3%</span> MoM</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PAID WORKSPACES</div>
          <div className="stat-value">1,126</div>
          <div className="stat-foot">Plus, Team, Enterprise</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">RENEWALS DUE</div>
          <div className="stat-value">86</div>
          <div className="stat-foot">Next 7 days</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PAYMENT FAILURES</div>
          <div className="stat-value">23</div>
          <div className="stat-foot red-text">Action required</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input placeholder="Search plans & billing…" />
          </label>
          <button className="btn btn-white" onClick={() => notify('Filters opened')}>
            <SlidersHorizontal size={13} /> Filters
          </button>
          <button className="btn btn-primary" onClick={() => notify('Create plan opened')}>
            <Plus size={14} /> Create plan
          </button>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-plans-cols">
            <span>PLAN</span>
            <span>WORKSPACES</span>
            <span>PRICE / MONTH</span>
            <span>STORAGE</span>
            <span>MEMBERS</span>
            <span>STATUS</span>
          </div>
          {plans.map((p) => (
            <div className="admin-table-row admin-plans-cols" key={p.plan}>
              <strong>{p.plan}</strong>
              <span>{p.workspaces}</span>
              <span>{p.price}</span>
              <span>{p.storage}</span>
              <span>{p.members}</span>
              <span>{p.status}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-split">
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Recent invoices</span>
          </div>
          {invoices.map((i) => (
            <div className="admin-list-row" key={i.id}>
              <span>{i.id}</span>
              <span className="admin-invoice-end">
                {i.amount} <span className={`pill ${i.tone}`}>{i.status}</span>
              </span>
            </div>
          ))}
        </section>

        <section className="panel admin-bar-panel">
          <div className="panel-head">
            <span className="panel-title">Payment collection</span>
          </div>
          <div className="admin-bars">
            <div className="admin-bar-row">
              <div className="admin-bar-head">
                <strong>Collected this month</strong>
                <span>₹6.84L</span>
              </div>
              <div className="progress"><span className="accent-fill" style={{ width: '88%' }} /></div>
            </div>
            <div className="admin-bar-row">
              <div className="admin-bar-head">
                <strong>Outstanding</strong>
                <span>₹42,800</span>
              </div>
              <div className="progress"><span className="accent-fill" style={{ width: '12%' }} /></div>
            </div>
          </div>
        </section>
      </div>
    </AdminLayout>
  )
}
