import { useState } from 'react'
import {
  UserPlus,
  Check,
  X,
  Send,
  FileText,
  ChevronDown,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { members as seedMembers, permissionMatrix } from '../data'
import { useUI } from '../ui'

export default function Team() {
  const { notify } = useUI()
  const [members, setMembers] = useState(seedMembers)
  const [approvals, setApprovals] = useState([
    {
      title: 'GST Return GSTR-3B — Oct 2026',
      meta: 'Uploaded by Rohan Joshi · needs Admin sign-off before sharing with client',
    },
    { title: 'Client KYC — Tanvi Desai (Aadhaar + PAN)', meta: 'Uploaded by Meera Patel · 2 of 2 fields verified' },
  ])
  const [comment, setComment] = useState('')
  const [comments, setComments] = useState([
    { author: 'Meera Patel', initials: 'MP', time: '10:42', text: '@Kavya ITC figure on page 2 matches the purchase register. OK to approve?', amber: true },
    { author: 'Kavya Shah', initials: 'KS', time: '10:55', text: 'Checking the e-way bill totals first, will approve by 2 pm.' },
  ])
  const [invite, setInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('Editor')

  function setRole(id, role) {
    setMembers((m) => m.map((x) => (x.id === id ? { ...x, role } : x)))
  }

  function postComment() {
    if (!comment.trim()) return
    setComments((c) => [...c, { author: 'Aryan Vaishnani', initials: 'AV', time: 'Now', text: comment }])
    setComment('')
    notify('Comment posted')
  }

  return (
    <AppShell vault="team">
      <div className="page-head">
        <div>
          <h1 className="page-title">Team</h1>
          <p className="page-sub">Members, roles and what each role is allowed to do in Patel &amp; Shah CA.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => setInvite(true)}>
            <UserPlus size={14} /> Invite members
          </button>
        </div>
      </div>

      <div className="team-layout">
        <div className="team-left">
          <section className="panel members-panel">
            <div className="panel-head">
              <span className="panel-title">Members · {members.length}</span>
              <button className="link-accent" onClick={() => notify('Bulk role editor opened')}>Bulk edit roles</button>
            </div>
            <div className="members-table">
              <div className="members-thead">
                <span>MEMBER</span>
                <span>ROLE</span>
                <span>LAST ACTIVE</span>
                <span>STATUS</span>
              </div>
              {members.map((m) => (
                <div className="member-row" key={m.id}>
                  <div className="member-id">
                    <span className={`avatar ${m.color}`}>{m.initials}</span>
                    <div>
                      <strong>{m.name}</strong>
                      <small>{m.email}</small>
                    </div>
                  </div>
                  <div className="role-cell">
                    {m.role === 'Owner' ? (
                      <span className="role-owner">Owner</span>
                    ) : (
                      <span className="role-select-wrap">
                        <select value={m.role} onChange={(e) => setRole(m.id, e.target.value)}>
                          <option>Admin</option>
                          <option>Editor</option>
                          <option>Viewer</option>
                        </select>
                        <ChevronDown size={12} />
                      </span>
                    )}
                  </div>
                  <span className="member-active">{m.active}</span>
                  <span className={`member-status ${m.status === 'Pending' ? 'pending' : ''}`}>{m.status}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="panel approvals-panel">
            <div className="panel-head">
              <span className="panel-title">Awaiting approval · {approvals.length}</span>
            </div>
            {approvals.map((a) => (
              <div className="approval-row" key={a.title}>
                <span className="doc-icon"><FileText size={15} /></span>
                <div className="approval-copy">
                  <strong>{a.title}</strong>
                  <small>{a.meta}</small>
                </div>
                <button className="btn btn-white btn-sm" onClick={() => notify('Changes requested')}>
                  Request changes
                </button>
                <button
                  className="btn btn-dark btn-sm"
                  onClick={() => {
                    setApprovals((list) => list.filter((x) => x.title !== a.title))
                    notify('Document approved')
                  }}
                >
                  Approve
                </button>
              </div>
            ))}
            {approvals.length === 0 && <p className="empty-note">Nothing waiting for approval.</p>}
          </section>
        </div>

        <aside className="team-right">
          <section className="panel matrix-panel">
            <div className="panel-head">
              <span className="panel-title">Permission matrix</span>
            </div>
            <div className="matrix">
              <div className="matrix-head">
                <span>ACTION</span>
                <span>OWNER</span>
                <span>ADMIN</span>
                <span>EDITOR</span>
                <span>VIEWER</span>
              </div>
              {permissionMatrix.map((row) => (
                <div className="matrix-row" key={row.action}>
                  <span>{row.action}</span>
                  {['owner', 'admin', 'editor', 'viewer'].map((role) => (
                    <span key={role} className={row[role] ? 'yes' : 'no'}>
                      {row[role] ? <Check size={13} /> : <X size={12} />}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </section>

          <section className="panel comments-panel">
            <div className="panel-head">
              <span className="panel-title">Comments · GSTR-3B Oct 2026</span>
            </div>
            <div className="team-comments">
              {comments.map((c, i) => (
                <div className="team-comment" key={i}>
                  <span className={`avatar small ${c.amber ? 'amber' : ''}`}>{c.initials}</span>
                  <div>
                    <div className="team-comment-head">
                      <strong>{c.author}</strong>
                      <span>{c.time}</span>
                    </div>
                    <p>
                      {c.text.split('@Kavya').map((part, idx, arr) => (
                        <span key={idx}>
                          {part}
                          {idx < arr.length - 1 && <span className="mention">@Kavya</span>}
                        </span>
                      ))}
                    </p>
                  </div>
                </div>
              ))}
            </div>
            <div className="team-comment-input">
              <input
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Write a comment, @ to mention"
                onKeyDown={(e) => e.key === 'Enter' && postComment()}
              />
              <button onClick={postComment} aria-label="Send comment"><Send size={14} /></button>
            </div>
          </section>
        </aside>
      </div>

      {invite && (
        <div className="modal-overlay" onMouseDown={() => setInvite(false)}>
          <div className="invite-modal fade-up" onMouseDown={(e) => e.stopPropagation()}>
            <div className="invite-head">
              <h2 className="serif">Invite to Patel &amp; Shah CA</h2>
              <button className="icon-btn bare" onClick={() => setInvite(false)}><X size={16} /></button>
            </div>
            <p className="muted">They’ll get an email with a secure link to join the team.</p>
            <label className="select-field" style={{ marginTop: 18 }}>
              <span className="field-label">EMAIL ADDRESS</span>
              <input
                className="plain-input"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="name@firm.in"
              />
            </label>
            <label className="select-field" style={{ marginTop: 14 }}>
              <span className="field-label">ROLE</span>
              <span className="select-wrap">
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  <option>Admin</option>
                  <option>Editor</option>
                  <option>Viewer</option>
                </select>
              </span>
            </label>
            <div className="invite-actions">
              <button className="btn btn-white" onClick={() => setInvite(false)}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (!inviteEmail.trim()) return
                  setInvite(false)
                  setInviteEmail('')
                  notify(`Invite sent to ${inviteEmail}`)
                }}
              >
                Send invite
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}
