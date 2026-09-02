import { useState } from 'react'
import { Copy, Check } from 'lucide-react'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'

const providers = [
  { id: 'drive', short: 'GD', name: 'Google Drive', copy: 'Import files from Drive and select folders to sync.' },
  { id: 'dropbox', short: 'DB', name: 'Dropbox', copy: 'Import files and keep selected folders in sync.' },
  { id: 'onedrive', short: 'OD', name: 'OneDrive', copy: 'Bring work files into your personal vault.' },
  { id: 'box', short: 'BX', name: 'Box', copy: 'Connect your organisation’s Box storage.' },
]

export default function SettingsIntegrations() {
  const { notify } = useUI()
  const [connected, setConnected] = useState({ drive: true })
  const [autoSave, setAutoSave] = useState(false)
  const email = 'aryan.k7m2q@in.docvault.app'

  async function copy() {
    try {
      await navigator.clipboard.writeText(email)
    } catch (e) {
      /* clipboard unavailable */
    }
    notify('Vault email address copied')
  }

  return (
    <SettingsLayout
      title="Connected apps"
      subtitle="Import, sync and send documents between DocVault and your favourite tools."
      crumb="INTEGRATIONS"
    >
      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">File storage integrations</span>
          <span className="settings-hint">2 available</span>
        </div>
        {providers.map((p) => {
          const on = connected[p.id]
          return (
            <div className="integration-row" key={p.id}>
              <span className={`integration-logo ${p.id}`}>{p.short}</span>
              <div>
                <strong>{p.name}</strong>
                <small>{p.copy}</small>
              </div>
              {on ? (
                <div className="integration-actions">
                  <span className="pill green">Connected</span>
                  <button
                    className="btn btn-white btn-sm"
                    onClick={() => { setConnected((c) => ({ ...c, [p.id]: false })); notify(`${p.name} disconnected`) }}
                  >
                    Manage
                  </button>
                </div>
              ) : (
                <button
                  className="btn btn-white btn-sm"
                  onClick={() => { setConnected((c) => ({ ...c, [p.id]: true })); notify(`${p.name} connected`) }}
                >
                  Connect
                </button>
              )}
            </div>
          )
        })}
      </section>

      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Email to vault</span>
        </div>
        <div className="settings-form">
          <p className="settings-copy">
            Forward an email or attachment to your private DocVault address to save it automatically.
          </p>
          <div className="email-field email-field-lg">
            <span>{email}</span>
            <button onClick={copy} aria-label="Copy address">
              <Copy size={14} />
            </button>
          </div>
        </div>
        <div className="settings-row">
          <div>
            <strong>Automatically save attachments</strong>
            <p>Only attachments from approved senders are imported.</p>
          </div>
          <button
            className={`switch ${autoSave ? 'on' : ''}`}
            onClick={() => { setAutoSave((v) => !v); notify(autoSave ? 'Auto-save off' : 'Auto-save on') }}
            aria-label="Toggle automatic attachment saving"
          />
        </div>
        <div className="settings-action-bar">
          <span>Approved senders are managed from your account security settings.</span>
          <button className="btn btn-white btn-sm" onClick={() => notify('Approved senders opened')}>
            <Check size={12} /> Manage senders
          </button>
        </div>
      </section>
    </SettingsLayout>
  )
}
