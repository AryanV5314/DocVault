import { useState } from 'react'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'

export default function SettingsLanguage() {
  const { notify } = useUI()
  const [prefs, setPrefs] = useState({
    language: 'English (India)',
    region: 'India',
    timezone: '(UTC +05:30) Chennai, Kolkata, Mumbai, New Delhi',
    format: 'DD MMM YYYY · 03 Nov 2026',
    week: 'Monday',
  })

  const set = (key) => (e) => setPrefs((p) => ({ ...p, [key]: e.target.value }))

  return (
    <SettingsLayout
      title="Language & region"
      subtitle="Choose how dates, times and numbers are displayed throughout DocVault."
      crumb="LANGUAGE"
    >
      <section className="panel settings-panel">
        <div className="panel-head">
          <span className="panel-title">Regional preferences</span>
        </div>
        <div className="settings-form">
          <div className="settings-form-grid">
            <label className="field">
              <span>Display language</span>
              <select value={prefs.language} onChange={set('language')}>
                <option>English (India)</option>
                <option>English (UK)</option>
                <option>हिन्दी</option>
                <option>ગુજરાતી</option>
              </select>
              <small>Language for menus, buttons and system messages.</small>
            </label>
            <label className="field">
              <span>Country or region</span>
              <select value={prefs.region} onChange={set('region')}>
                <option>India</option>
                <option>United Kingdom</option>
                <option>United States</option>
                <option>Singapore</option>
              </select>
            </label>
            <label className="field">
              <span>Time zone</span>
              <select value={prefs.timezone} onChange={set('timezone')}>
                <option>(UTC +05:30) Chennai, Kolkata, Mumbai, New Delhi</option>
                <option>(UTC +00:00) London</option>
                <option>(UTC -05:00) New York</option>
              </select>
            </label>
            <label className="field">
              <span>Date format</span>
              <select value={prefs.format} onChange={set('format')}>
                <option>DD MMM YYYY · 03 Nov 2026</option>
                <option>DD/MM/YYYY · 03/11/2026</option>
                <option>MMM DD, YYYY · Nov 03, 2026</option>
              </select>
            </label>
            <label className="field">
              <span>First day of week</span>
              <select value={prefs.week} onChange={set('week')}>
                <option>Monday</option>
                <option>Sunday</option>
                <option>Saturday</option>
              </select>
            </label>
          </div>
        </div>
        <div className="settings-action-bar">
          <span>Preview: 03 Nov 2026 · 1:30 PM IST</span>
          <button className="btn btn-primary" onClick={() => notify('Regional preferences saved')}>Save preferences</button>
        </div>
      </section>
    </SettingsLayout>
  )
}
