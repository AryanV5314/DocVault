import { useState } from 'react'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'

export default function SettingsProfile() {
  const { notify } = useUI()
  const [profile, setProfile] = useState({
    fullName: 'Aryan Vaishnani',
    displayName: 'Aryan',
    email: 'aryan.vaishnani@example.com',
    phone: '+91 98765 43210',
    company: '',
    title: '',
  })

  const set = (key) => (e) => setProfile((p) => ({ ...p, [key]: e.target.value }))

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
          <span className="avatar profile-avatar">AV</span>
          <div className="profile-photo-copy">
            <strong>Aryan Vaishnani</strong>
            <p>Your profile photo is visible to people you share documents with.</p>
            <div className="profile-photo-actions">
              <button className="btn btn-white btn-sm" onClick={() => notify('Choose a photo to upload')}>Upload photo</button>
              <button className="btn btn-ghost btn-sm" onClick={() => notify('Profile photo removed')}>Remove</button>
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
              <input value={profile.fullName} onChange={set('fullName')} />
            </label>
            <label className="field">
              <span>Display name</span>
              <input value={profile.displayName} onChange={set('displayName')} />
            </label>
            <label className="field">
              <span>Email address</span>
              <input value={profile.email} onChange={set('email')} disabled />
              <small>Verified · Used for sign-in and account notices</small>
            </label>
            <label className="field">
              <span>Phone number</span>
              <input value={profile.phone} onChange={set('phone')} />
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
          <span>Last updated 28 Oct 2026</span>
          <button className="btn btn-primary" onClick={() => notify('Profile saved')}>Save profile</button>
        </div>
      </section>
    </SettingsLayout>
  )
}
