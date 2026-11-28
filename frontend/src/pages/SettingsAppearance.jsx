import { useState } from 'react'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'
import { useTheme } from '../lib/theme'

const themes = [
  { id: 'light', name: 'Light', copy: 'Clean and bright' },
  { id: 'dark', name: 'Dark', copy: 'Low-light workspace' },
  { id: 'system', name: 'System', copy: 'Follow device settings' },
]

const prefs = [
  { id: 'compact', title: 'Compact document rows', body: 'Show more documents in the library at once.' },
  { id: 'thumbs', title: 'Show file thumbnails', body: 'Display document previews in the library.' },
  { id: 'motion', title: 'Reduce motion', body: 'Minimise interface animations.' },
]

export default function SettingsAppearance() {
  const { notify } = useUI()
  const { choice: theme, setChoice: setTheme } = useTheme()
  const [options, setOptions] = useState({ compact: false, thumbs: true, motion: false })

  return (
    <SettingsLayout
      title="Appearance"
      subtitle="Personalise your workspace. These preferences apply to your account."
      crumb="APPEARANCE"
    >
      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Theme</span>
        </div>
        <div className="theme-grid">
          {themes.map((t) => (
            <button
              key={t.id}
              className={`theme-card ${theme === t.id ? 'active' : ''}`}
              onClick={() => { setTheme(t.id); notify(`${t.name} theme selected`) }}
            >
              <span className={`theme-preview ${t.id}`}>
                <i /><i /><i />
              </span>
              <strong>{t.name}</strong>
              <small>{t.copy}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Display preferences</span>
        </div>
        {prefs.map((p) => (
          <div className="settings-row" key={p.id}>
            <div>
              <strong>{p.title}</strong>
              <p>{p.body}</p>
            </div>
            <button
              className={`switch ${options[p.id] ? 'on' : ''}`}
              aria-label={`Toggle ${p.title}`}
              onClick={() => setOptions((o) => ({ ...o, [p.id]: !o[p.id] }))}
            />
          </div>
        ))}
      </section>
    </SettingsLayout>
  )
}
