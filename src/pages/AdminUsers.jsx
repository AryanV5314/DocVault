import { useState } from 'react'
import { Download, Plus, Search, SlidersHorizontal } from 'lucide-react'
import AdminLayout from '../components/AdminLayout'
import { useUI } from '../ui'

const users = [
  { name: 'Ritu Mehta', email: 'ritu.mehta@mehtaco.in', workspace: 'Mehta & Co.', plan: 'Team', verified: 'Verified', status: 'Active' },
  { name: 'Harsh Solanki', email: 'harsh.s@gmail.com', workspace: 'Personal', plan: 'Free', verified: 'Verified', status: 'Active' },
  { name: 'Nirav Bhatt', email: 'nirav@bhattlaw.in', workspace: 'Bhatt Legal', plan: 'Team', verified: 'Verified', status: 'Review' },
  { name: 'Divya Kapadia', email: 'divya.k@outlook.com', workspace: 'Personal', plan: 'Plus', verified: 'Pending', status: 'Active' },
  { name: 'Aakash Patel', email: 'aakash@patelstudio.in', workspace: 'Patel Studio', plan: 'Enterprise', verified: 'Verified', status: 'Suspended' },
]

const statusTone = { Active: 'green', Review: 'amber', Suspended: 'red' }

export default function AdminUsers() {
  const { notify } = useUI()
  const [query, setQuery] = useState('')
  const rows = users.filter(
    (u) =>
      u.name.toLowerCase().includes(query.toLowerCase()) ||
      u.email.toLowerCase().includes(query.toLowerCase()) ||
      u.workspace.toLowerCase().includes(query.toLowerCase()),
  )

  return (
    <AdminLayout
      title="Users & workspaces"
      subtitle="Manage accounts, verification, workspace ownership and access."
      actions={
        <>
          <button className="btn btn-white" onClick={() => notify('User report exported')}>
            <Download size={14} /> Export report
          </button>
          <button className="btn btn-primary" onClick={() => notify('Invite user opened')}>
            <Plus size={14} /> Invite user
          </button>
        </>
      }
    >
      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">TOTAL ACCOUNTS</div>
          <div className="stat-value">12,408</div>
          <div className="stat-foot"><span className="up">+4.8%</span> this month</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">ACTIVE USERS</div>
          <div className="stat-value">8,214</div>
          <div className="stat-foot">66.2% of accounts</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">PENDING VERIFICATION</div>
          <div className="stat-value">184</div>
          <div className="stat-foot">Needs review</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">SUSPENDED ACCOUNTS</div>
          <div className="stat-value">27</div>
          <div className="stat-foot">Across 19 workspaces</div>
        </div>
      </div>

      <section className="panel admin-table-panel">
        <div className="admin-toolbar">
          <label className="admin-search">
            <Search size={13} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search users & workspaces…" />
          </label>
          <button className="btn btn-white" onClick={() => notify('Filters opened')}>
            <SlidersHorizontal size={13} /> Filters
          </button>
          <button className="btn btn-primary" onClick={() => notify('Invite user opened')}>
            <Plus size={14} /> Invite user
          </button>
        </div>

        <div className="admin-table">
          <div className="admin-table-head admin-users-cols">
            <span>USER</span>
            <span>WORKSPACE</span>
            <span>PLAN</span>
            <span>VERIFICATION</span>
            <span>STATUS</span>
          </div>
          {rows.map((u) => (
            <div className="admin-table-row admin-users-cols" key={u.email}>
              <div className="admin-user-cell">
                <strong>{u.name}</strong>
                <small>{u.email}</small>
              </div>
              <span>{u.workspace}</span>
              <span>{u.plan}</span>
              <span>{u.verified}</span>
              <span><span className={`pill ${statusTone[u.status]}`}>{u.status}</span></span>
            </div>
          ))}
          {rows.length === 0 && <p className="admin-empty">No accounts match “{query}”.</p>}
        </div>
      </section>
    </AdminLayout>
  )
}
