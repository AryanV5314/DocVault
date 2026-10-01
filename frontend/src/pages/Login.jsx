import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, ShieldCheck, Check } from 'lucide-react'
import Logo from '../components/Logo'
import { useUI } from '../ui'

export default function Login() {
  const navigate = useNavigate()
  const { notify } = useUI()
  const [email, setEmail] = useState('aryan.vaishnani@example.com')
  const [password, setPassword] = useState('docvault2026')
  const [show, setShow] = useState(false)
  const [trust, setTrust] = useState(true)
  const [digits, setDigits] = useState(['4', '8', '1', '9', '1', ''])
  const [seconds, setSeconds] = useState(24)
  const inputs = useRef([])

  useEffect(() => {
    const t = window.setInterval(() => setSeconds((s) => (s <= 1 ? 30 : s - 1)), 1000)
    return () => window.clearInterval(t)
  }, [])

  function setDigit(i, value) {
    const clean = value.replace(/\D/g, '').slice(-1)
    setDigits((prev) => {
      const next = [...prev]
      next[i] = clean
      return next
    })
    if (clean && i < 5) inputs.current[i + 1]?.focus()
  }

  function onCodeKey(e, i) {
    if (e.key === 'Backspace' && !digits[i] && i > 0) inputs.current[i - 1]?.focus()
  }

  function submit(e) {
    e?.preventDefault()
    if (!email) return
    navigate('/app/dashboard')
  }

  return (
    <div className="auth-page">
      <section className="auth-left">
        <div className="auth-logo">
          <Logo />
        </div>

        <form className="auth-form" onSubmit={submit}>
          <h1 className="serif">Welcome back.</h1>
          <p className="auth-sub">Sign in to open your vault.</p>

          <label className="auth-field">
            <span className="eyebrow">Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="you@example.com"
            />
          </label>

          <label className="auth-field">
            <span className="eyebrow">Password</span>
            <span className="password-wrap">
              <input
                type={show ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
              <button type="button" onClick={() => setShow((v) => !v)} className="eye-btn" aria-label="Show password">
                {show ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </span>
          </label>

          <div className="auth-row">
            <button type="button" className="check-row" onClick={() => setTrust((v) => !v)}>
              <span className={`checkbox ${trust ? 'checked' : ''}`}>{trust && <Check size={11} />}</span>
              Trust this device for 30 days
            </button>
            <Link to="/forgot-password" className="link-accent auth-link">
              Forgot password?
            </Link>
          </div>

          <button type="submit" className="btn btn-primary auth-submit">
            Continue <ArrowRight size={15} />
          </button>

          <p className="auth-switch">
            New to DocVault? <Link to="/signup">Create a vault</Link>
          </p>
        </form>

        <div className="auth-foot">AES-256 at rest · TLS 1.3 · Mumbai region</div>
      </section>

      <section className="auth-right">
        <div className="auth-right-top">
          <span className="auth-step">STEP 2 OF 2 · TWO-FACTOR VERIFICATION</span>
          <span className="secured-stamp">SECURED</span>
        </div>

        <div className="twofactor-card">
          <span className="twofactor-icon">
            <ShieldCheck size={17} />
          </span>
          <h2>Enter the 6-digit code</h2>
          <p>Open your authenticator app and type the code for DocVault.</p>

          <div className="otp-row">
            {digits.map((d, i) => (
              <input
                key={i}
                ref={(el) => (inputs.current[i] = el)}
                value={d}
                inputMode="numeric"
                maxLength={1}
                autoFocus={i === 5}
                onChange={(e) => setDigit(i, e.target.value)}
                onKeyDown={(e) => onCodeKey(e, i)}
                className={i === 5 ? 'active' : ''}
                aria-label={`Digit ${i + 1}`}
              />
            ))}
          </div>

          <div className="otp-progress">
            <span style={{ width: '55%' }} />
          </div>
          <div className="otp-meta">
            <span>Code refreshes in {seconds}s</span>
            <button onClick={() => notify('Backup code entry enabled')}>Use a backup code</button>
          </div>
        </div>

        <h2 className="auth-quote serif">
          Behind two locks,
          <br />
          <em>always.</em>
        </h2>
      </section>
    </div>
  )
}
