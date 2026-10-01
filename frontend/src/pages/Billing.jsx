import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import SettingsLayout from '../components/SettingsLayout'
import { useUI } from '../ui'

const plans = [
  {
    name: 'Free',
    price: '₹0',
    sub: '/month',
    features: ['10 GB storage', '200 OCR pages a month', '10 active share links', 'Expiry reminders by email'],
    cta: 'Your plan',
    kind: 'current',
  },
  {
    name: 'Plus',
    price: '₹199',
    sub: '/month',
    features: ['100 GB storage', 'Unlimited OCR', 'Password and view-limit links', 'Redaction and e-sign'],
    cta: 'Upgrade to Plus',
    kind: 'accent',
  },
  {
    name: 'Team',
    price: '₹799',
    sub: '/month · 5 seats',
    features: ['1 TB shared storage', 'Roles and approvals', 'Audit log export', 'API keys and webhooks'],
    cta: 'Start 14-day trial',
    kind: 'dark',
  },
]

export default function Billing() {
  const { notify } = useUI()
  const [drive, setDrive] = useState(true)
  const [dropbox, setDropbox] = useState(false)

  return (
    <SettingsLayout
      title="Billing & plan"
      subtitle="You are on the Free plan. Upgrade when you need more space or a team."
      crumb="BILLING & PLAN"
    >
      <section className="panel usage-panel">
        <div className="usage-col">
          <span className="eyebrow">STORAGE</span>
          <div className="usage-value">4.2 <small>of 10 GB</small></div>
          <div className="progress"><span style={{ width: '42%' }} /></div>
          <div className="usage-foot">47 documents · 1.9 GB in versions</div>
        </div>
        <div className="usage-col">
          <span className="eyebrow">SHARED LINKS</span>
          <div className="usage-value">6 <small>of 10 active</small></div>
          <div className="progress"><span style={{ width: '60%' }} /></div>
          <div className="usage-foot">Free plan limit</div>
        </div>
        <div className="usage-col">
          <span className="eyebrow">OCR PAGES THIS MONTH</span>
          <div className="usage-value">142 <small>of 200</small></div>
          <div className="progress"><span className="amber-fill" style={{ width: '71%' }} /></div>
          <div className="usage-foot amber-text">Resets 1 Dec · 58 left</div>
        </div>
      </section>

      <div className="plan-grid">
        {plans.map((plan) => (
          <article className={`plan-card ${plan.kind}`} key={plan.name}>
            <div className="plan-head">
              <span className="plan-name">{plan.name}</span>
              {plan.kind === 'current' && <span className="current-badge">CURRENT</span>}
            </div>
            <div className="plan-price">
              <span className="serif">{plan.price}</span>
              <small>{plan.sub}</small>
            </div>
            <ul>
              {plan.features.map((f) => (
                <li key={f}><Check size={13} /> {f}</li>
              ))}
            </ul>
            <button
              className={`btn ${plan.kind === 'current' ? 'btn-white' : plan.kind === 'accent' ? 'btn-primary' : 'btn-dark'} plan-btn`}
              onClick={() =>
                notify(
                  plan.kind === 'current'
                    ? 'You are already on the Free plan'
                    : plan.kind === 'accent'
                      ? 'Checkout for Plus opened'
                      : 'Team trial started',
                )
              }
            >
              {plan.cta}
            </button>
          </article>
        ))}
      </div>

      <div className="billing-bottom">
        <section className="panel invoices-panel">
          <div className="panel-head">
            <span className="panel-title">Invoices</span>
            <button className="link-accent" onClick={() => notify('Billing email updated')}>Billing email</button>
          </div>
          <div className="invoice-head">
            <span>DATE</span>
            <span>DESCRIPTION</span>
            <span>AMOUNT</span>
            <span>STATUS</span>
            <span />
          </div>
          <div className="invoice-row">
            <span>14 Oct 2026</span>
            <span><strong>OCR pack · 500 extra pages</strong></span>
            <span>₹49.00</span>
            <span><span className="pill green">Paid</span></span>
            <button className="invoice-pdf" onClick={() => notify('Invoice downloaded')}>PDF</button>
          </div>
          <div className="invoice-row">
            <span>02 Sep 2026</span>
            <span><strong>Account created · Free plan</strong></span>
            <span>₹0.00</span>
            <span><span className="pill green">Paid</span></span>
            <button className="invoice-pdf" onClick={() => notify('Invoice downloaded')}>PDF</button>
          </div>
          <p className="invoice-note">Invoices appear here after each payment</p>
        </section>

        <section className="panel integrations-panel">
          <div className="panel-head">
            <span className="panel-title">Integrations &amp; email-to-vault</span>
          </div>
          <div className="integration-row">
            <span className="integration-logo drive">GD</span>
            <div>
              <strong>Google Drive</strong>
              <small>Import files from a folder</small>
            </div>
            {drive ? (
              <button className="connected" onClick={() => { setDrive(false); notify('Google Drive disconnected') }}>Connected</button>
            ) : (
              <button className="connect-btn" onClick={() => { setDrive(true); notify('Google Drive connected') }}>Connect</button>
            )}
          </div>
          <div className="integration-row">
            <span className="integration-logo dropbox">DB</span>
            <div>
              <strong>Dropbox</strong>
              <small>Import and auto-sync</small>
            </div>
            {dropbox ? (
              <button className="connected" onClick={() => { setDropbox(false); notify('Dropbox disconnected') }}>Connected</button>
            ) : (
              <button className="connect-btn" onClick={() => { setDropbox(true); notify('Dropbox connected') }}>Connect</button>
            )}
          </div>
          <div className="email-vault">
            <strong>Your vault’s email address</strong>
            <div className="email-field">
              <span>aryan.k7m2q@in.docvault.app</span>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText('aryan.k7m2q@in.docvault.app')
                  } catch (e) {
                    /* ignore */
                  }
                  notify('Email address copied')
                }}
              >
                <Copy size={14} />
              </button>
            </div>
          </div>
        </section>
      </div>
    </SettingsLayout>
  )
}
