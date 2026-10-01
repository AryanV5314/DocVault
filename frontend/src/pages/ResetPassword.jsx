import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react'
import Logo from '../components/Logo'
import { useUI } from '../ui'

const rules = [
  { key: 'length', label: 'At least 12 characters', test: (v) => v.length >= 12 },
  { key: 'upper', label: 'One uppercase letter', test: (v) => /[A-Z]/.test(v) },
  { key: 'number', label: 'One number', test: (v) => /\d/.test(v) },
  { key: 'symbol', label: 'One special character', test: (v) => /[^A-Za-z0-9]/.test(v) },
]

export default function ResetPassword() {
  const navigate = useNavigate()
  const { notify } = useUI()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)

  function submit(e) {
    e.preventDefault()
    if (!rules.every((r) => r.test(password))) {
      notify('Your password does not meet every requirement yet')
      return
    }
    if (password !== confirm) {
      notify('Passwords do not match')
      return
    }
    notify('Password reset. Sign in with your new password.')
    navigate('/login')
  }

  return (
    <div className="reset-page">
      <header className="reset-top">
        <Logo />
        <span className="reset-breadcrumb">ACCOUNT RECOVERY <em>/</em> SECURE RESET</span>
      </header>

      <main className="reset-main">
        <form className="reset-panel" onSubmit={submit}>
          <span className="auth-icon"><Lock size={18} strokeWidth={1.6} /></span>
          <span className="eyebrow reset-eyebrow">FINAL STEP · LINK VERIFIED</span>
          <h1 className="serif">Set a new password</h1>
          <p className="add-sub">Create a strong password for your DocVault account. Make sure it’s one you haven’t used before.</p>

          <label className="auth-field">
            <span className="eyebrow">New password</span>
            <span className="password-wrap">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                autoComplete="new-password"
              />
              <button type="button" className="eye-btn" onClick={() => setShow((v) => !v)} aria-label="Show password">
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          </label>

          <label className="auth-field">
            <span className="eyebrow">Confirm new password</span>
            <span className="password-wrap">
              <input
                type={show ? 'text' : 'password'}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="Re-enter new password"
                autoComplete="new-password"
              />
              <button type="button" className="eye-btn" onClick={() => setShow((v) => !v)} aria-label="Show password">
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          </label>

          <div className="password-rules">
            <span className="eyebrow">Password requirements</span>
            <div className="password-rules-grid">
              {rules.map((r) => (
                <span key={r.key} className={r.test(password) ? 'met' : ''}>
                  <i /> {r.label}
                </span>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary auth-submit">
            Reset password <ArrowRight size={15} />
          </button>

          <Link to="/login" className="reset-back"><span aria-hidden="true">‹</span> Back to sign in</Link>
        </form>

        <aside className="reset-aside">
          <strong>Keep your account protected.</strong>
          <p>Use a unique password and never share your sign-in details with anyone.</p>
        </aside>
      </main>

      <footer className="reset-foot">
        <span><ShieldCheck size={13} /> ENCRYPTED CONNECTION</span>
        <span>YOUR PASSWORD IS PRIVATE</span>
      </footer>
    </div>
  )
}
