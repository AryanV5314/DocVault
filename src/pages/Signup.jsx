import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Eye, EyeOff, Check, Upload, ScanLine, BellRing, Share2 } from 'lucide-react'
import AuthLayout from '../components/AuthLayout'
import { useUI } from '../ui'

const features = [
  { icon: Upload, title: 'Upload', copy: 'Scan with your phone or drop in a PDF' },
  { icon: ScanLine, title: 'Extract', copy: 'Names, ID numbers and dates read for you' },
  { icon: BellRing, title: 'Remind', copy: 'Alerts at 30, 15 and 7 days before expiry' },
  { icon: Share2, title: 'Share', copy: 'A 10-character code or link you can switch off' },
]

export default function Signup() {
  const navigate = useNavigate()
  const { notify } = useUI()
  const [form, setForm] = useState({
    name: 'Aryan Vaishnani',
    mobile: '',
    email: '',
    password: '',
  })
  const [show, setShow] = useState(false)
  const [agree, setAgree] = useState(true)

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const score = [form.password.length >= 12, /\d/.test(form.password), /[^A-Za-z0-9]/.test(form.password)].filter(Boolean).length
  const strength = form.password ? ['Weak', 'Fair', 'Good', 'Strong'][score] : ''

  function submit(e) {
    e.preventDefault()
    if (!form.name || !form.email) {
      notify('Add your name and email to create the vault')
      return
    }
    navigate('/verify-email', { state: { email: form.email } })
  }

  return (
    <AuthLayout
      step="STEP 1 OF 3 · CREATE ACCOUNT"
      stamp="FREE FOREVER"
      quote={
        <>
          Every document,
          <br />
          <em>on file</em> and on time.
        </>
      }
      aside={
        <div className="auth-feature-list">
          {features.map(({ icon: Icon, title, copy }) => (
            <div className="auth-feature-row" key={title}>
              <span className="auth-feature-icon">
                <Icon size={16} strokeWidth={1.6} />
              </span>
              <div>
                <strong>{title}</strong>
                <span>{copy}</span>
              </div>
            </div>
          ))}
        </div>
      }
    >
      <form onSubmit={submit}>
        <h1 className="serif">Create your vault.</h1>
        <p className="auth-sub">Free for 10 GB. No card needed.</p>

        <div className="sso-row">
          <button type="button" className="sso-btn" onClick={() => notify('Continue with Google')}>
            <span className="sso-mark google">G</span> Google
          </button>
          <button type="button" className="sso-btn" onClick={() => notify('Continue with Microsoft')}>
            <span className="sso-mark microsoft"><i /><i /><i /><i /></span> Microsoft
          </button>
        </div>

        <div className="auth-divider"><span>OR WITH EMAIL</span></div>

        <div className="field-grid two">
          <label className="auth-field">
            <span className="eyebrow">Full name</span>
            <input value={form.name} onChange={set('name')} autoComplete="name" placeholder="Your full name" />
          </label>
          <label className="auth-field">
            <span className="eyebrow">Mobile (optional)</span>
            <input value={form.mobile} onChange={set('mobile')} autoComplete="tel" placeholder="+91 98XXX XXXXX" />
          </label>
        </div>

        <label className="auth-field">
          <span className="eyebrow">Email</span>
          <input
            type="email"
            value={form.email}
            onChange={set('email')}
            autoComplete="email"
            placeholder="you@example.com"
          />
        </label>

        <label className="auth-field auth-field-tight">
          <span className="eyebrow">Password</span>
          <span className="password-wrap">
            <input
              type={show ? 'text' : 'password'}
              value={form.password}
              onChange={set('password')}
              autoComplete="new-password"
              placeholder="12+ characters, a number and a symbol"
            />
            <button type="button" onClick={() => setShow((v) => !v)} className="eye-btn" aria-label="Show password">
              {show ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </span>
        </label>

        <div className="password-strength">
          <div className="strength-bars">
            {[0, 1, 2].map((i) => (
              <span key={i} className={score > i ? 'on' : ''} />
            ))}
          </div>
          <span className={score >= 3 ? 'strong' : ''}>{strength}</span>
        </div>
        <p className="auth-hint">12+ characters, a number and a symbol</p>

        <button type="button" className="check-row auth-terms" onClick={() => setAgree((v) => !v)}>
          <span className={`checkbox ${agree ? 'checked' : ''}`}>{agree && <Check size={11} />}</span>
          <span>
            I agree to the <strong>Terms</strong> and <strong>Privacy Policy</strong>. My documents are encrypted
            before upload.
          </span>
        </button>

        <button type="submit" className="btn btn-primary auth-submit">
          Create vault <ArrowRight size={15} />
        </button>

        <p className="auth-switch">
          Already have a vault? <Link to="/login">Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  )
}
