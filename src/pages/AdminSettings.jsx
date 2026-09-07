import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { useUI } from '../ui'

const settings = [
  { setting: 'MFA for administrators', description: 'Mandatory for all privileged accounts', value: 'Enabled' },
  { setting: 'Session idle timeout', description: 'Automatically end inactive sessions', value: '30 minutes' },
  { setting: 'Failed login attempts', description: 'Lock after repeated failures', value: '5 attempts' },
  { setting: 'Password minimum length', description: 'Account password policy', value: '12 characters' },
  { setting: 'Audit log retention', description: 'Immutable event history', value: '365 days' },
]

const notifications = [
  { label: 'Service incident alerts', value: 'Enabled' },
  { label: 'Payment failure alerts', value: 'Enabled' },
  { label: 'Weekly usage digest', value: 'Monday 09:00 IST' },
]

const services = [
  { label: 'Amazon S3', value: 'Connected' },
  { label: 'OCR processing', value: 'Connected' },
  { label: 'Email delivery', value: 'Connected' },
  { label: 'Payment gateway', value: 'Connected' },
]

export default function AdminSettings() {
  const { notify } = useUI()

  return (
    <AdminLayout
      title="Platform settings"
      subtitle="Configure global policies, notifications, integrations and maintenance."
      actions={
        <>
          <button className="btn btn-white" onClick={() => notify('Settings report exported')}>
            <Download size={14} /> Export report
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add setting opened')}>
            <Plus size={14} /> Add new
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">DEFAULT REGION</div>
          <div className="stat-value">ap-south-1</div>
          <div className="stat-foot">Mumbai</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">TIMEZONE</div>
          <div className="stat-value">IST</div>
          <div className="stat-foot">UTC +05:30</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PASSWORD MINIMUM</div>
          <div className="stat-value">12 chars</div>
          <div className="stat-foot">Policy baseline</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">AUDIT RETENTION</div>
          <div className="stat-value">365 days</div>
          <div className="stat-foot">Immutable archive</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input placeholder="Search platform settings…" />
          </label>
          <button className="btn btn-white" onClick={() => notify('Filters opened')}>
            <SlidersHorizontal size={13} /> Filters
          </button>
          <button className="btn btn-primary" onClick={() => notify('Add setting opened')}>
            <Plus size={14} /> Add new
          </button>
        </div>
        <div className="admin-table">
          <div className="admin-table-head admin-settings-cols">
            <span>SETTING</span>
            <span>DESCRIPTION</span>
            <span>CURRENT VALUE</span>
          </div>
          {settings.map((s) => (
            <div className="admin-table-row admin-settings-cols" key={s.setting}>
              <strong>{s.setting}</strong>
              <span>{s.description}</span>
              <span>{s.value}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="admin-split">
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Notifications &amp; email</span>
          </div>
          {notifications.map((n) => (
            <div className="admin-list-row" key={n.label}>
              <span>{n.label}</span>
              <span className="pill green">{n.value}</span>
            </div>
          ))}
        </section>

        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Connected services</span>
          </div>
          {services.map((s) => (
            <div className="admin-list-row" key={s.label}>
              <span>{s.label}</span>
              <span className="pill green">{s.value}</span>
            </div>
          ))}
        </section>
      </div>
    </AdminLayout>
  )
}
