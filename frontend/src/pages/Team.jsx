import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  UserPlus,
  Plus,
  Check,
  X,
  Send,
  FileText,
  ChevronDown,
  Loader2,
  AlertCircle,
  Trash2,
  Users,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { useUI } from '../ui'
import { teamsApi, ROLE_OPTIONS, DOCUMENT_PERMISSIONS } from '../lib/teamsApi'
import { documentsApi, formatFileSize } from '../lib/documentsApi'
import { formatDate, initials, relativeTime } from '../lib/format'

const AVATAR_COLORS = ['brown', 'slate', 'green', 'amber']

function avatarColor(id) {
  const value = String(id || '')
  let hash = 0
  for (let i = 0; i < value.length; i += 1) hash = (hash * 31 + value.charCodeAt(i)) % 997
  return AVATAR_COLORS[hash % AVATAR_COLORS.length]
}

function roleLabel(role) {
  if (role === 'owner') return 'Owner'
  return ROLE_OPTIONS.find((option) => option.value === role)?.label || role
}

const ROLE_CAP = { owner: 3, admin: 3, editor: 2, viewer: 1 }
const PERMISSION_RANK = { view: 1, edit: 2, manage: 3 }

function cappedPermission(permission, role) {
  const value = Math.min(PERMISSION_RANK[permission] || 1, ROLE_CAP[role] || 1)
  return value === 3 ? 'manage' : value === 2 ? 'edit' : 'view'
}

function permissionLabel(permission) {
  return DOCUMENT_PERMISSIONS.find((option) => option.value === permission)?.label || permission
}

export default function Team() {
  const { notify } = useUI()
  const [teams, setTeams] = useState([])
  const [activeId, setActiveId] = useState('')
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [confirmingRemoval, setConfirmingRemoval] = useState('')

  const [invite, setInvite] = useState(false)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteRole, setInviteRole] = useState('editor')
  const [inviteError, setInviteError] = useState('')

  const [creating, setCreating] = useState(false)
  const [newTeamName, setNewTeamName] = useState('')
  const [createError, setCreateError] = useState('')

  const [shareOpen, setShareOpen] = useState(false)
  const [shareEditing, setShareEditing] = useState(null)
  const [ownedDocs, setOwnedDocs] = useState([])
  const [ownedLoading, setOwnedLoading] = useState(false)
  const [shareDocId, setShareDocId] = useState('')
  const [sharePermission, setSharePermission] = useState('view')
  const [shareScope, setShareScope] = useState('everyone')
  const [shareGrants, setShareGrants] = useState({})
  const [shareError, setShareError] = useState('')

  const [commentDocId, setCommentDocId] = useState('')
  const [comments, setComments] = useState([])
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [comment, setComment] = useState('')

  const loadDetail = useCallback(async (teamId) => {
    if (!teamId) {
      setDetail(null)
      return
    }
    setDetailLoading(true)
    setError('')
    try {
      const data = await teamsApi.get(teamId)
      setDetail(data)
      setCommentDocId(data.documents?.[0]?.document_public_id || '')
    } catch (err) {
      setDetail(null)
      setError(err.message || 'Could not load that team.')
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const loadTeams = useCallback(
    async (preferId) => {
      setLoading(true)
      setError('')
      try {
        const rows = await teamsApi.list()
        const list = Array.isArray(rows) ? rows : []
        setTeams(list)
        const next =
          preferId && list.some((team) => team.public_id === preferId)
            ? preferId
            : list[0]?.public_id || ''
        setActiveId(next)
        if (next) {
          await loadDetail(next)
        } else {
          setDetail(null)
        }
      } catch (err) {
        setError(err.message || 'Could not load your teams.')
      } finally {
        setLoading(false)
      }
    },
    [loadDetail],
  )

  useEffect(() => {
    loadTeams()
  }, [loadTeams])

  const capabilities = detail?.capabilities || {}
  const myRole = detail?.team.my_role

  const sharedIds = useMemo(
    () => new Set((detail?.documents || []).map((row) => row.document_public_id)),
    [detail],
  )
  const shareable = useMemo(
    () => ownedDocs.filter((doc) => !sharedIds.has(doc.public_id)),
    [ownedDocs, sharedIds],
  )

  async function switchTeam(teamId) {
    if (!teamId || teamId === activeId) return
    setActiveId(teamId)
    setComments([])
    setCommentDocId('')
    await loadDetail(teamId)
  }

  async function changeRole(member, role) {
    if (!detail || role === member.role || busy) return
    setBusy(`role-${member.id}`)
    try {
      const updated = await teamsApi.updateMember(detail.team.public_id, member.id, role)
      setDetail((current) => ({
        ...current,
        members: current.members.map((row) => (row.id === member.id ? updated : row)),
      }))
      notify(`${member.name.split(' ')[0]} is now ${roleLabel(role)}`)
    } catch (err) {
      notify(err.message || 'That role change was not allowed.')
    } finally {
      setBusy('')
    }
  }

  async function removeMember(member) {
    const key = `member-${member.id}`
    if (confirmingRemoval !== key) {
      setConfirmingRemoval(key)
      window.setTimeout(() => setConfirmingRemoval(''), 4000)
      return
    }
    setBusy(key)
    try {
      await teamsApi.removeMember(detail.team.public_id, member.id)
      setDetail((current) => ({
        ...current,
        team: {
          ...current.team,
          member_count:
            member.status === 'active'
              ? Math.max(0, current.team.member_count - 1)
              : current.team.member_count,
        },
        members: current.members.filter((row) => row.id !== member.id),
      }))
      notify(`${member.name} removed from the team`)
    } catch (err) {
      notify(err.message || 'That member could not be removed.')
    } finally {
      setBusy('')
      setConfirmingRemoval('')
    }
  }

  async function sendInvite() {
    const email = inviteEmail.trim().toLowerCase()
    if (!email) {
      setInviteError('Enter an email address first.')
      return
    }
    setBusy('invite')
    setInviteError('')
    try {
      const member = await teamsApi.invite(detail.team.public_id, { email, role: inviteRole })
      setDetail((current) => ({
        ...current,
        team: {
          ...current.team,
          member_count: current.team.member_count + (member.status === 'active' ? 1 : 0),
        },
        members: [...current.members, member],
      }))
      setInvite(false)
      setInviteEmail('')
      setInviteRole('editor')
      notify(
        member.status === 'active'
          ? `${member.name} added to the team`
          : `Invite sent to ${email}`,
      )
    } catch (err) {
      setInviteError(err.message || 'The invite could not be sent.')
    } finally {
      setBusy('')
    }
  }

  async function createTeam() {
    const name = newTeamName.trim()
    if (!name) {
      setCreateError('Give the team a name first.')
      return
    }
    setBusy('create')
    setCreateError('')
    try {
      const team = await teamsApi.create(name)
      setCreating(false)
      setNewTeamName('')
      notify(`${team.name} created`)
      await loadTeams(team.public_id)
    } catch (err) {
      setCreateError(err.message || 'The team could not be created.')
    } finally {
      setBusy('')
    }
  }

  async function openShare() {
    setShareOpen(true)
    setShareEditing(null)
    setShareError('')
    setShareDocId('')
    setSharePermission('view')
    setShareScope('everyone')
    setShareGrants({})
    if (ownedDocs.length) return
    setOwnedLoading(true)
    try {
      const data = await documentsApi.list({ limit: 100 })
      setOwnedDocs(Array.isArray(data?.documents) ? data.documents : [])
    } catch (err) {
      setShareError(err.message || 'Could not load your documents.')
    } finally {
      setOwnedLoading(false)
    }
  }

  function editShare(row) {
    setShareOpen(true)
    setShareEditing(row)
    setShareDocId(row.document_public_id)
    setSharePermission(row.permission)
    setShareError('')
    if (row.shared_with_everyone) {
      setShareScope('everyone')
      setShareGrants({})
      return
    }
    setShareScope('members')
    setShareGrants(
      Object.fromEntries(row.shared_with.map((grant) => [grant.member_id, grant.permission])),
    )
  }

  function toggleShareMember(memberId) {
    setShareGrants((current) => {
      const next = { ...current }
      if (next[memberId]) delete next[memberId]
      else next[memberId] = 'view'
      return next
    })
  }

  async function submitShare() {
    if (!shareDocId) {
      setShareError('Choose a document to share.')
      return
    }
    const members =
      shareScope === 'members'
        ? Object.entries(shareGrants).map(([memberId, permission]) => ({
            member_id: Number(memberId),
            permission,
          }))
        : []
    if (shareScope === 'members' && members.length === 0) {
      setShareError('Choose at least one member, or share with the whole team.')
      return
    }
    setBusy('share')
    setShareError('')
    try {
      if (shareEditing) {
        const updated = await teamsApi.updateDocument(
          detail.team.public_id,
          shareEditing.document_public_id,
          { permission: sharePermission, members },
        )
        setDetail((current) => ({
          ...current,
          documents: current.documents.map((item) =>
            item.document_public_id === updated.document_public_id ? updated : item,
          ),
        }))
        notify('Document access updated')
      } else {
        const row = await teamsApi.shareDocument(detail.team.public_id, {
          document_public_id: shareDocId,
          permission: sharePermission,
          members,
        })
        setDetail((current) => ({
          ...current,
          team: { ...current.team, document_count: current.team.document_count + 1 },
          documents: [row, ...current.documents],
        }))
        notify(
          members.length
            ? 'Document shared with the selected members'
            : 'Document shared with the whole team',
        )
      }
      setShareOpen(false)
    } catch (err) {
      setShareError(err.message || 'That document could not be shared.')
    } finally {
      setBusy('')
    }
  }

  async function changePermission(row, permission) {
    if (permission === row.permission || busy) return
    setBusy(`doc-${row.document_public_id}`)
    try {
      const updated = await teamsApi.updateDocument(
        detail.team.public_id,
        row.document_public_id,
        { permission },
      )
      setDetail((current) => ({
        ...current,
        documents: current.documents.map((item) =>
          item.document_public_id === row.document_public_id ? updated : item,
        ),
      }))
      notify('Document access updated')
    } catch (err) {
      notify(err.message || 'That document access could not be changed.')
    } finally {
      setBusy('')
    }
  }

  async function unshare(row) {
    setBusy(`doc-${row.document_public_id}`)
    try {
      await teamsApi.removeDocument(detail.team.public_id, row.document_public_id)
      setDetail((current) => ({
        ...current,
        team: { ...current.team, document_count: Math.max(0, current.team.document_count - 1) },
        documents: current.documents.filter(
          (item) => item.document_public_id !== row.document_public_id,
        ),
      }))
      if (commentDocId === row.document_public_id) setCommentDocId('')
      notify('Document removed from the team')
    } catch (err) {
      notify(err.message || 'That document could not be removed.')
    } finally {
      setBusy('')
    }
  }

  useEffect(() => {
    let cancelled = false
    if (!commentDocId) {
      setComments([])
      return undefined
    }
    setCommentsLoading(true)
    documentsApi
      .comments(commentDocId)
      .then((rows) => {
        if (!cancelled) setComments(Array.isArray(rows) ? rows : [])
      })
      .catch(() => {
        if (!cancelled) setComments([])
      })
      .finally(() => {
        if (!cancelled) setCommentsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [commentDocId])

  async function postComment() {
    if (!comment.trim() || !commentDocId) return
    setBusy('comment')
    try {
      const row = await documentsApi.addComment(commentDocId, comment.trim())
      setComments((list) => [...list, row])
      setComment('')
    } catch (err) {
      notify(err.message || 'The comment could not be posted.')
    } finally {
      setBusy('')
    }
  }

  const selectedDoc = detail?.documents?.find((row) => row.document_public_id === commentDocId)
  const canComment = Boolean(capabilities.comment) && Boolean(commentDocId)
  const sharePermissionOptions = DOCUMENT_PERMISSIONS.filter(
    (option) => option.value !== 'manage' || myRole === 'owner' || myRole === 'admin',
  )
  const grantableMembers = detail?.members?.filter((member) => !member.is_me) || []

  return (
    <AppShell
      vault="team"
      teamName={detail?.team.name}
      teamMeta={detail ? `Team · ${detail.team.member_count} members` : 'Team workspace'}
      teamStats={
        detail
          ? {
              documents_total: detail.team.document_count,
              storage_used_bytes: detail.team.storage_used_bytes,
            }
          : null
      }
    >
      <div className="page-head">
        <div>
          <h1 className="page-title">Team</h1>
          <p className="page-sub">
            {detail
              ? `${detail.team.name} · ${detail.team.member_count} members · ${detail.team.document_count} documents shared`
              : 'Members, roles and what each role is allowed to do.'}
          </p>
        </div>
        <div className="page-actions">
          {teams.length > 0 && (
            <div className="team-switch">
              <select value={activeId} onChange={(e) => switchTeam(e.target.value)}>
                {teams.map((team) => (
                  <option key={team.public_id} value={team.public_id}>
                    {team.name}
                  </option>
                ))}
              </select>
              <ChevronDown size={12} />
            </div>
          )}
          <button className="btn btn-white" onClick={() => setCreating(true)}>
            <Plus size={14} /> New team
          </button>
          {detail && capabilities.invite_members && (
            <button className="btn btn-primary" onClick={() => setInvite(true)}>
              <UserPlus size={14} /> Invite members
            </button>
          )}
        </div>
      </div>

      {loading && (
        <section className="panel team-loading">
          <Loader2 size={18} className="spin" />
          <strong>Loading your teams…</strong>
        </section>
      )}

      {!loading && error && (
        <section className="panel team-loading">
          <AlertCircle size={18} />
          <strong>{error}</strong>
          <button className="btn btn-white" onClick={() => loadTeams()}>
            Try again
          </button>
        </section>
      )}

      {!loading && !error && teams.length === 0 && (
        <section className="panel team-empty">
          <div className="eyebrow">Team workspaces</div>
          <h3 className="serif">No teams yet.</h3>
          <p>
            Create a team, invite members and share specific documents from your vault with
            view, edit or manage access.
          </p>
          <button className="btn btn-primary" onClick={() => setCreating(true)}>
            <Plus size={14} /> Create your first team
          </button>
        </section>
      )}

      {!loading && !error && teams.length > 0 && (
        <>
          {detailLoading || !detail ? (
            <section className="panel team-loading">
              <Loader2 size={18} className="spin" />
              <strong>Loading team…</strong>
            </section>
          ) : (
            <div className="team-layout">
              <div className="team-left">
                <section className="panel members-panel">
                  <div className="panel-head">
                    <span className="panel-title">Members · {detail.members.length}</span>
                    <span className="team-role-note">You are {roleLabel(myRole)}</span>
                  </div>
                  <div className="members-table">
                    <div className="members-thead">
                      <span>MEMBER</span>
                      <span>ROLE</span>
                      <span>JOINED</span>
                      <span>STATUS</span>
                      <span />
                    </div>
                    {detail.members.map((member) => {
                      const controllable =
                        capabilities.manage_roles &&
                        member.role !== 'owner' &&
                        !member.is_me &&
                        (myRole === 'owner' || member.role !== 'admin')
                      const removable =
                        capabilities.remove_members &&
                        member.role !== 'owner' &&
                        !member.is_me &&
                        (myRole === 'owner' || member.role !== 'admin')
                      return (
                        <div className="member-row" key={member.id}>
                          <div className="member-id">
                            <span className={`avatar ${avatarColor(member.id)}`}>
                              {initials(member.name)}
                            </span>
                            <div>
                              <strong>
                                {member.name}
                                {member.is_me ? ' (you)' : ''}
                              </strong>
                              <small>{member.email}</small>
                            </div>
                          </div>
                          <div className="role-cell">
                            {controllable ? (
                              <span className="role-select-wrap">
                                <select
                                  value={member.role}
                                  disabled={busy === `role-${member.id}`}
                                  onChange={(e) => changeRole(member, e.target.value)}
                                >
                                  {ROLE_OPTIONS.map((option) => (
                                    <option key={option.value} value={option.value}>
                                      {option.label}
                                    </option>
                                  ))}
                                </select>
                                <ChevronDown size={12} />
                              </span>
                            ) : (
                              <span className={member.role === 'owner' ? 'role-owner' : 'role-static'}>
                                {roleLabel(member.role)}
                              </span>
                            )}
                          </div>
                          <span className="member-active">
                            {member.status === 'pending'
                              ? 'Invite sent'
                              : member.joined_at
                                ? relativeTime(member.joined_at)
                                : '—'}
                          </span>
                          <span className={`member-status ${member.status === 'pending' ? 'pending' : ''}`}>
                            {member.status === 'pending' ? 'Pending' : 'Active'}
                          </span>
                          <span className="member-actions">
                            {removable && (
                              <button
                                className={`icon-btn bare member-remove ${
                                  confirmingRemoval === `member-${member.id}` ? 'confirming' : ''
                                }`}
                                title="Remove member"
                                disabled={busy === `member-${member.id}`}
                                onClick={() => removeMember(member)}
                              >
                                <X size={13} />
                              </button>
                            )}
                          </span>
                        </div>
                      )
                    })}
                  </div>
                </section>

                <section className="panel team-docs-panel">
                  <div className="panel-head">
                    <span className="panel-title">Shared documents · {detail.documents.length}</span>
                    {capabilities.share_documents && (
                      <button className="link-accent" onClick={openShare}>
                        Share a document
                      </button>
                    )}
                  </div>
                  {detail.documents.length > 0 ? (
                    <div className="team-docs">
                      <div className="team-doc-row team-doc-head">
                        <span>DOCUMENT</span>
                        <span>ACCESS</span>
                        <span>ADDED</span>
                        <span />
                      </div>
                      {detail.documents.map((row) => {
                        const canManage =
                          row.is_owner ||
                          (capabilities.manage_documents &&
                            (myRole === 'owner' || myRole === 'admin'))
                        return (
                          <div className="team-doc-row" key={row.document_public_id}>
                            <div className="team-doc-id">
                              <span className="doc-icon">
                                <FileText size={15} />
                              </span>
                              <span>
                                <strong>{row.name}</strong>
                                <small>
                                  {row.file_type ? `${row.file_type.toUpperCase()} · ` : ''}
                                  {formatFileSize(row.file_size_bytes)} · shared by{' '}
                                  {row.shared_by_name || row.owner_name}
                                  {row.comment_count > 0 ? ` · ${row.comment_count} comments` : ''}
                                </small>
                                <span className="team-doc-access">
                                  <Users size={10} />
                                  {row.shared_with_everyone
                                    ? 'Everyone in the team'
                                    : row.shared_with.map((grant) => grant.name).join(', ')}
                                  {canManage && (
                                    <button
                                      className="link-accent"
                                      onClick={() => editShare(row)}
                                    >
                                      Manage access
                                    </button>
                                  )}
                                </span>
                              </span>
                            </div>
                            <div className="role-cell">
                              {canManage ? (
                                <span className="role-select-wrap">
                                  <select
                                    value={row.permission}
                                    disabled={busy === `doc-${row.document_public_id}`}
                                    onChange={(e) => changePermission(row, e.target.value)}
                                  >
                                    {sharePermissionOptions.map((option) => (
                                      <option key={option.value} value={option.value}>
                                        {option.label}
                                      </option>
                                    ))}
                                  </select>
                                  <ChevronDown size={12} />
                                </span>
                              ) : (
                                <span className="role-static">
                                  {DOCUMENT_PERMISSIONS.find((o) => o.value === row.permission)?.label ||
                                    row.permission}
                                </span>
                              )}
                            </div>
                            <span className="member-active">{formatDate(row.added_at)}</span>
                            <span className="member-actions">
                              {canManage && (
                                <button
                                  className="icon-btn bare member-remove"
                                  title="Remove from team"
                                  disabled={busy === `doc-${row.document_public_id}`}
                                  onClick={() => unshare(row)}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </span>
                          </div>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="empty-note">No documents have been shared with this team yet.</p>
                  )}
                </section>

                <section className="panel member-access-panel">
                  <div className="panel-head">
                    <span className="panel-title">Shared documents by member</span>
                    <span className="team-role-note">Who can open what</span>
                  </div>
                  <div className="member-access-list">
                    {detail.members.map((member) => {
                      const rows = detail.documents
                        .map((doc) => {
                          const grant = doc.shared_with.find(
                            (item) => item.member_id === member.id,
                          )
                          if (doc.shared_with_everyone) {
                            return { doc, permission: cappedPermission(doc.permission, member.role) }
                          }
                          if (grant) {
                            return { doc, permission: cappedPermission(grant.permission, member.role) }
                          }
                          if (member.role === 'owner' || member.role === 'admin') {
                            return { doc, permission: cappedPermission(doc.permission, member.role) }
                          }
                          return null
                        })
                        .filter(Boolean)
                      return (
                        <div className="member-access-row" key={member.id}>
                          <span className={`avatar small ${avatarColor(member.id)}`}>
                            {initials(member.name)}
                          </span>
                          <div className="member-access-body">
                            <div className="member-access-name">
                              <strong>{member.name}</strong>
                              <small>
                                {roleLabel(member.role)} ·{' '}
                                {member.status === 'pending'
                                  ? 'invite pending'
                                  : `${rows.length} document${rows.length === 1 ? '' : 's'}`}
                              </small>
                            </div>
                            {rows.length > 0 ? (
                              <div className="member-access-docs">
                                {rows.map(({ doc, permission }) => (
                                  <span className="access-chip" key={doc.document_public_id}>
                                    {doc.name}
                                    <em>{permissionLabel(permission)}</em>
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <small className="empty-note">No documents shared with them yet.</small>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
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
                    {detail.permission_matrix.map((row) => (
                      <div className="matrix-row" key={row.key}>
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
                    <span className="panel-title">Comments</span>
                    {detail.documents.length > 0 && (
                      <span className="team-comment-doc">
                        <select value={commentDocId} onChange={(e) => setCommentDocId(e.target.value)}>
                          {detail.documents.map((row) => (
                            <option key={row.document_public_id} value={row.document_public_id}>
                              {row.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={11} />
                      </span>
                    )}
                  </div>
                  <div className="team-comments">
                    {commentsLoading && <p className="empty-note">Loading comments…</p>}
                    {!commentsLoading && !commentDocId && (
                      <p className="empty-note">Share a document to start a discussion.</p>
                    )}
                    {!commentsLoading &&
                      commentDocId &&
                      comments.map((row) => (
                        <div className="team-comment" key={row.id}>
                          <span className={`avatar small ${row.is_mine ? 'amber' : ''}`}>
                            {row.author_initials}
                          </span>
                          <div>
                            <div className="team-comment-head">
                              <strong>{row.author_name}</strong>
                              <span>{relativeTime(row.created_at)}</span>
                            </div>
                            <p>{row.body}</p>
                          </div>
                        </div>
                      ))}
                    {!commentsLoading && commentDocId && comments.length === 0 && (
                      <p className="empty-note">
                        No comments on {selectedDoc?.name || 'this document'} yet.
                      </p>
                    )}
                  </div>
                  <div className="team-comment-input">
                    <input
                      value={comment}
                      onChange={(e) => setComment(e.target.value)}
                      placeholder={canComment ? 'Write a comment' : 'You cannot comment in this team'}
                      disabled={!canComment || busy === 'comment'}
                      onKeyDown={(e) => e.key === 'Enter' && postComment()}
                    />
                    <button
                      onClick={postComment}
                      aria-label="Send comment"
                      disabled={!canComment || busy === 'comment'}
                    >
                      <Send size={14} />
                    </button>
                  </div>
                </section>
              </aside>
            </div>
          )}
        </>
      )}

      {invite && detail && (
        <div className="modal-overlay" onMouseDown={() => setInvite(false)}>
          <div className="invite-modal fade-up" onMouseDown={(e) => e.stopPropagation()}>
            <div className="invite-head">
              <h2 className="serif">Invite to {detail.team.name}</h2>
              <button className="icon-btn bare" onClick={() => setInvite(false)}>
                <X size={16} />
              </button>
            </div>
            <p className="muted">They’ll get an email with a secure link to join the team.</p>
            <label className="select-field" style={{ marginTop: 18 }}>
              <span className="field-label">EMAIL ADDRESS</span>
              <input
                className="plain-input"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="name@firm.in"
                autoFocus
              />
            </label>
            <label className="select-field" style={{ marginTop: 14 }}>
              <span className="field-label">ROLE</span>
              <span className="select-wrap">
                <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}>
                  {ROLE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </span>
            </label>
            {inviteError && <p className="form-error">{inviteError}</p>}
            <div className="invite-actions">
              <button className="btn btn-white" onClick={() => setInvite(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy === 'invite'} onClick={sendInvite}>
                {busy === 'invite' ? 'Sending…' : 'Send invite'}
              </button>
            </div>
          </div>
        </div>
      )}

      {creating && (
        <div className="modal-overlay" onMouseDown={() => setCreating(false)}>
          <div className="invite-modal fade-up" onMouseDown={(e) => e.stopPropagation()}>
            <div className="invite-head">
              <h2 className="serif">Create a team</h2>
              <button className="icon-btn bare" onClick={() => setCreating(false)}>
                <X size={16} />
              </button>
            </div>
            <p className="muted">
              You become the owner. Invite members and share documents after creating it.
            </p>
            <label className="select-field" style={{ marginTop: 18 }}>
              <span className="field-label">TEAM NAME</span>
              <input
                className="plain-input"
                value={newTeamName}
                onChange={(e) => setNewTeamName(e.target.value)}
                placeholder="Patel & Shah CA"
                autoFocus
              />
            </label>
            {createError && <p className="form-error">{createError}</p>}
            <div className="invite-actions">
              <button className="btn btn-white" onClick={() => setCreating(false)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={busy === 'create'} onClick={createTeam}>
                {busy === 'create' ? 'Creating…' : 'Create team'}
              </button>
            </div>
          </div>
        </div>
      )}

      {shareOpen && detail && (
        <div className="modal-overlay" onMouseDown={() => setShareOpen(false)}>
          <div className="invite-modal fade-up share-doc-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="invite-head">
              <h2 className="serif">
                {shareEditing ? 'Manage document access' : `Share with ${detail.team.name}`}
              </h2>
              <button className="icon-btn bare" onClick={() => setShareOpen(false)}>
                <X size={16} />
              </button>
            </div>
            <p className="muted">
              Share a document with the whole team or only specific members, each with their
              own view, edit or manage access.
            </p>
            {shareEditing ? (
              <div className="share-doc-fixed">
                <FileText size={15} />
                <span>
                  <strong>{shareEditing.name}</strong>
                  <small>
                    Shared by {shareEditing.shared_by_name || shareEditing.owner_name}
                  </small>
                </span>
              </div>
            ) : ownedLoading ? (
              <p className="empty-note">Loading your documents…</p>
            ) : shareable.length === 0 ? (
              <p className="empty-note">
                Every document you can share is already in this team.
              </p>
            ) : (
              <label className="select-field" style={{ marginTop: 18 }}>
                <span className="field-label">DOCUMENT</span>
                <span className="select-wrap">
                  <select value={shareDocId} onChange={(e) => setShareDocId(e.target.value)}>
                    <option value="">Choose a document</option>
                    {shareable.map((doc) => (
                      <option key={doc.public_id} value={doc.public_id}>
                        {doc.name}
                      </option>
                    ))}
                  </select>
                </span>
              </label>
            )}

            {(shareEditing || (!ownedLoading && shareable.length > 0)) && (
              <>
                <div className="share-scope" role="group" aria-label="Who can open this document">
                  <button
                    type="button"
                    className={shareScope === 'everyone' ? 'active' : ''}
                    onClick={() => setShareScope('everyone')}
                  >
                    <Users size={13} /> Everyone in team
                  </button>
                  <button
                    type="button"
                    className={shareScope === 'members' ? 'active' : ''}
                    onClick={() => setShareScope('members')}
                  >
                    <UserPlus size={13} /> Specific members
                  </button>
                </div>

                {shareScope === 'everyone' ? (
                  <label className="select-field" style={{ marginTop: 14 }}>
                    <span className="field-label">ACCESS FOR EVERY MEMBER</span>
                    <span className="select-wrap">
                      <select
                        value={sharePermission}
                        onChange={(e) => setSharePermission(e.target.value)}
                      >
                        {sharePermissionOptions.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label} — {option.hint}
                          </option>
                        ))}
                      </select>
                    </span>
                  </label>
                ) : (
                  <div className="share-member-list">
                    {grantableMembers.length === 0 && (
                      <p className="empty-note">Invite another member to share one-to-one.</p>
                    )}
                    {grantableMembers.map((member) => {
                      const selected = Boolean(shareGrants[member.id])
                      return (
                        <div
                          className={`share-member-row ${selected ? 'selected' : ''}`}
                          key={member.id}
                        >
                          <button
                            type="button"
                            className="share-member-toggle"
                            onClick={() => toggleShareMember(member.id)}
                          >
                            <span className={`share-check ${selected ? 'on' : ''}`}>
                              {selected && <Check size={11} />}
                            </span>
                            <span className="share-member-name">
                              <strong>{member.name}</strong>
                              <small>
                                {member.email} · {roleLabel(member.role)}
                                {member.status === 'pending' ? ' · invite pending' : ''}
                              </small>
                            </span>
                          </button>
                          {selected && (
                            <span className="role-select-wrap">
                              <select
                                value={shareGrants[member.id]}
                                onChange={(e) =>
                                  setShareGrants((current) => ({
                                    ...current,
                                    [member.id]: e.target.value,
                                  }))
                                }
                              >
                                {sharePermissionOptions.map((option) => (
                                  <option key={option.value} value={option.value}>
                                    {option.label}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown size={11} />
                            </span>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </>
            )}

            {shareError && <p className="form-error">{shareError}</p>}
            <div className="invite-actions">
              <button className="btn btn-white" onClick={() => setShareOpen(false)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={
                  busy === 'share' ||
                  (!shareEditing && (ownedLoading || shareable.length === 0))
                }
                onClick={submitShare}
              >
                {busy === 'share'
                  ? 'Saving…'
                  : shareEditing
                    ? 'Save access'
                    : 'Share document'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}
