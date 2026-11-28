import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'
import { useTheme } from '../lib/theme'
import { usePreferences } from '../lib/preferences'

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
  const { options, toggle } = usePreferences()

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
            <div className="settings-row-actions">
              <span className={`switch-state ${options[p.id] ? 'on' : ''}`}>
                {options[p.id] ? 'On' : 'Off'}
              </span>
              <button
                type="button"
                className={`switch ${options[p.id] ? 'on' : ''}`}
                aria-label={`Toggle ${p.title}`}
                aria-pressed={Boolean(options[p.id])}
                title={options[p.id] ? 'On' : 'Off'}
                onClick={() => toggle(p.id)}
              />
            </div>
          </div>
        ))}
      </section>
    </SettingsLayout>
  )
}
