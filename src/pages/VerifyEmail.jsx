import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Mail, Clock, Info } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { useUI } from '../ui'

export default function VerifyEmail() {
  const navigate = useNavigate()
  const location = useLocation()
  const { notify } = useUI()
  const email = location.state?.email || 'aryan.vaishnani@example.com'
  const [digits, setDigits] = useState(['4', '8', '1', '9', '5', '7'])
  const [seconds, setSeconds] = useState(9 * 60 + 12)
  const inputs = useRef([])

  useEffect(() => {
    const t = window.setInterval(() => setSeconds((s) => (s <= 1 ? 0 : s - 1)), 1000)
    return () => window.clearInterval(t)
  }, [])

  const timer = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  function setDigit(i, value) {
    const clean = value.replace(/\D/g, '').slice(-1)
    setDigits((prev) => prev.map((d, idx) => (idx === i ? clean : d)))
    if (clean && i < 5) inputs.current[i + 1]?.focus()
  }

  function onKey(e, i) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus()
  }

  function submit(e) {
    e.preventDefault()
    if (digits.some((d) => !d)) {
      notify('Enter the full 6-digit code')
      return
    }
    notify('Email verified')
    navigate('/onboarding')
  }

  return (
    <AuthLayout
      step="STEP 2 OF 3 · VERIFY EMAIL"
      stamp="CODE SENT"
      back={{ to: '/signup', label: 'Back to sign up' }}
      quote={
        <>
          Verified in <em>seconds</em>,
          <br />
          protected for years.
        </>
      }
      aside={
        <article className="email-preview">
          <div className="email-preview-head">
            <span className="email-preview-logo"><span /></span>
            <div>
              <strong>DocVault</strong>
              <span>no-reply@docvault.app · just now</span>
            </div>
          </div>
          <div className="email-preview-body">
            <span className="eyebrow">VERIFY YOUR EMAIL</span>
            <h3 className="serif">Your verification code</h3>
            <p>
              Use this code to finish creating your vault. It expires in 10 minutes. If you didn’t sign up, ignore
              this email.
            </p>
            <div className="email-code">4 8 1 9 5 7</div>
            <small>Never share this code. DocVault will never ask for it by phone or chat.</small>
          </div>
        </article>
      }
    >
      <span className="auth-icon"><Mail size={18} strokeWidth={1.6} /></span>
      <h1 className="serif">Check your email.</h1>
      <p className="auth-sub">
        We sent a 6-digit code to <strong>{email}</strong>. Enter it to verify your account.
      </p>

      <form onSubmit={submit}>
        <div className="otp-light">
          {digits.map((d, i) => (
            <input
              key={i}
              ref={(el) => (inputs.current[i] = el)}
              value={d}
              inputMode="numeric"
              maxLength={1}
              onChange={(e) => setDigit(i, e.target.value)}
              onKeyDown={(e) => onKey(e, i)}
              className={i === 4 ? 'active' : ''}
              aria-label={`Digit ${i + 1}`}
            />
          ))}
        </div>

        <div className="otp-light-meta">
          <Clock size={12} /> Code expires in <strong>{timer}</strong>
        </div>
        <div className="otp-light-progress">
          <span style={{ width: `${Math.max(4, (seconds / (10 * 60)) * 100)}%` }} />
        </div>

        <button type="submit" className="btn btn-primary auth-submit">
          Verify and continue
        </button>

        <div className="auth-inline-row">
          <span>
            Didn’t get it?{' '}
            <button type="button" className="link-accent" onClick={() => notify('A new code is on its way')}>
              Resend in 24s
            </button>
          </span>
          <Link to="/signup" className="link-accent">Change email</Link>
        </div>

        <div className="auth-note">
          <Info size={14} strokeWidth={1.7} />
          <span>
            <strong>Still nothing?</strong> Check spam, or sign in with Google instead. Codes work once and only for
            this sign-up.
          </span>
        </div>
      </form>
    </AuthLayout>
  )
}
