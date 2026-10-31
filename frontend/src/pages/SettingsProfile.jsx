import { useEffect, useState } from 'react'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'
import { authApi } from '../lib/authApi'
import { useSession } from '../lib/session'
import { formatDate, initials } from '../lib/format'

const emptyForm = {
  fullName: '',
  displayName: '',
  email: '',
  phone: '',
  company: '',
  title: '',
}

export default function SettingsProfile() {
  const { notify } = useUI()
  const { user, refresh } = useSession()
  const [profile, setProfile] = useState(emptyForm)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!user) return
    setProfile({
      fullName: user.name || '',
      displayName: user.display_name || '',
      email: user.email || '',
      phone: user.phone || '',
      company: user.company || '',
      title: user.job_title || '',
    })
  }, [user])

  const set = (key) => (e) => setProfile((p) => ({ ...p, [key]: e.target.value }))

  async function save() {
    if (saving) return
    setSaving(true)
    try {
      await authApi.updateProfile({
        name: profile.fullName,
        display_name: profile.displayName,
        phone: profile.phone,
        company: profile.company,
        job_title: profile.title,
      })
      await refresh()
      notify('Profile saved')
    } catch (err) {
      notify(err.message || 'Could not save your profile.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <SettingsLayout
      title="Your profile"
      subtitle="Keep your account details up to date so your team knows who they are working with."
      crumb="PROFILE"
    >
      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Profile photo</span>
          <span className="settings-hint">JPG or PNG · Max 5 MB</span>
        </div>
        <div className="profile-photo-row">
          <span className="avatar profile-avatar">{initials(profile.fullName || user?.name)}</span>
          <div className="profile-photo-copy">
            <strong>{profile.fullName || 'Your name'}</strong>
            <p>Your profile photo is visible to people you share documents with.</p>
            <div className="profile-photo-actions">
              <button className="btn btn-white btn-sm" onClick={() => notify('Photo upload is coming soon')}>
                Upload photo
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => notify('No profile photo to remove')}>
                Remove
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Personal information</span>
        </div>
        <div className="settings-form">
          <div className="settings-form-grid">
            <label className="field">
              <span>Full name</span>
              <input value={profile.fullName} onChange={set('fullName')} autoComplete="name" />
            </label>
            <label className="field">
              <span>Display name</span>
              <input value={profile.displayName} onChange={set('displayName')} placeholder="How we greet you" />
            </label>
            <label className="field">
              <span>Email address</span>
              <input value={profile.email} disabled />
              <small>
                {user?.email_verified ? 'Verified' : 'Verification pending'} · Used for sign-in and account notices
              </small>
            </label>
            <label className="field">
              <span>Phone number</span>
              <input value={profile.phone} onChange={set('phone')} autoComplete="tel" placeholder="+91 98765 43210" />
              <small>Used for account recovery and security alerts</small>
            </label>
            <label className="field">
              <span>Company / organisation</span>
              <input value={profile.company} onChange={set('company')} placeholder="Add your organisation" />
            </label>
            <label className="field">
              <span>Job title</span>
              <input value={profile.title} onChange={set('title')} placeholder="Add your role" />
            </label>
          </div>
        </div>
        <div className="settings-action-bar">
          <span>{user?.updated_at ? `Last updated ${formatDate(user.updated_at)}` : 'Changes apply to your whole account'}</span>
          <button className="btn btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving…' : 'Save profile'}
          </button>
        </div>
      </section>
    </SettingsLayout>
  )
}
