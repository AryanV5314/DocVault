import { useState } from 'react'
import { Link } from 'react-router-dom'
import { KeyRound, ArrowRight, Mail, ShieldCheck, Check } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { useUI } from '../ui'

export default function ForgotPassword() {
  const { notify } = useUI()
  const [email, setEmail] = useState('aryan.vaishnani@example.com')
  const [sent, setSent] = useState(true)

  function submit(e) {
    e.preventDefault()
    if (!email) {
      notify('Enter the email you signed up with')
      return
    }
    setSent(true)
    notify('Reset link sent to your email')
  }

  return (
    <AuthLayout
      step="NEXT · SET A NEW PASSWORD"
      stamp="LINK VERIFIED"
      back={{ to: '/login', label: 'Back to sign in' }}
      quote={
        <>
          Locked out for a minute,
          <br />
          <em>never</em> for good.
        </>
      }
      aside={
        <div className="reset-card">
          <span className="twofactor-icon"><ShieldCheck size={17} /></span>
          <h3 className="serif">Choose a new password</h3>
          <p className="reset-card-sub">For {email}</p>

          <label className="reset-field">
            <span className="eyebrow">NEW PASSWORD</span>
            <input type="password" value="docvault-new-2026" readOnly />
          </label>
          <label className="reset-field">
            <span className="eyebrow">CONFIRM PASSWORD</span>
            <input type="password" value="docvault-new-2026" readOnly />
          </label>

          <div className="reset-checks">
            <span><Check size={12} /> 12+ characters</span>
            <span><Check size={12} /> A number</span>
            <span><Check size={12} /> A symbol</span>
            <span className="muted-check">○ Not used before</span>
          </div>

          <button className="btn btn-primary reset-btn" onClick={() => notify('Password reset and signed in')}>
            Reset password and sign in
          </button>
          <p className="reset-note"><ShieldCheck size={13} /> You’ll be signed out on all other devices after the reset.</p>
        </div>
      }
    >
      <span className="auth-icon"><KeyRound size={18} strokeWidth={1.6} /></span>
      <h1 className="serif">Forgot your password?</h1>
      <p className="auth-sub">
        Enter the email you signed up with. We’ll send a link to choose a new password.
      </p>

      <form onSubmit={submit}>
        <label className="auth-field auth-field-icon">
          <span className="eyebrow">Email</span>
          <span className="input-icon-wrap">
            <Mail size={15} strokeWidth={1.7} />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </span>
        </label>

        <button type="submit" className="btn btn-primary auth-submit">
          Send reset link <ArrowRight size={15} />
        </button>

        {sent && (
          <div className="auth-success">
            <Check size={14} />
            <div>
              <strong>Link sent</strong>
              <p>If an account exists for this email, the link arrives within a minute. It works once and expires in 30 minutes.</p>
            </div>
          </div>
        )}

        <p className="auth-switch">
          Remembered it? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
