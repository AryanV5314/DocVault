import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'

const signIn = [
  { title: 'Email address', body: 'aryan.vaishnani@example.com · Verified', action: 'Change email', kind: 'white' },
  { title: 'Password', body: 'Last changed 12 Sep 2026', action: 'Change password', kind: 'white' },
  { title: 'Two-factor authentication', body: 'Add another layer of protection to your account.', action: 'Manage', badge: 'Enabled', kind: 'white' },
  { title: 'Recovery codes', body: 'Generate backup codes in case you lose access to your authenticator.', action: 'View codes', kind: 'white' },
]

const sessions = [
  { device: 'Windows · Chrome', detail: 'Ahmedabad, India · This device · Last active now', current: true },
  { device: 'Android · Chrome', detail: 'Ahmedabad, India · Last active 2 hours ago', current: false },
]

export default function SettingsAccount() {
  const { notify } = useUI()

  return (
    <SettingsLayout
      title="Account & security"
      subtitle="Protect your DocVault account and manage how you sign in."
      crumb="ACCOUNT"
    >
      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Sign-in details</span>
        </div>
        {signIn.map((row) => (
          <div className="settings-row" key={row.title}>
            <div>
              <strong>{row.title}</strong>
              <p>{row.body}</p>
            </div>
            <div className="settings-row-actions">
              {row.badge && <span className="pill green">{row.badge}</span>}
              <button
                className={`btn btn-${row.kind} btn-sm`}
                onClick={() => notify(`${row.action} opened`)}
              >
                {row.action}
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Active sessions</span>
          <span className="settings-hint">2 devices</span>
        </div>
        {sessions.map((s) => (
          <div className="settings-row" key={s.device}>
            <div>
              <strong>{s.device}</strong>
              <p>{s.detail}</p>
            </div>
            <div className="settings-row-actions">
              {s.current ? (
                <span className="pill green">Current</span>
              ) : (
                <button className="btn btn-ghost btn-sm danger-outline" onClick={() => notify('Session revoked')}>
                  Revoke
                </button>
              )}
            </div>
          </div>
        ))}
        <div className="settings-action-bar">
          <span>Sign out from devices you no longer use.</span>
          <button className="btn btn-white btn-sm danger-outline" onClick={() => notify('Signed out of all other sessions')}>
            Sign out all other sessions
          </button>
        </div>
      </section>
    </SettingsLayout>
  )
}
