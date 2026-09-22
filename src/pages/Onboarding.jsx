import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Check,
  Upload,
  User,
  GraduationCap,
  Briefcase,
  Users,
  FileText,
  ArrowRight,
} from 'lucide-react'
import Logo from '../components/Logo'
import { useUI } from '../ui'

const TOTAL = 4

const useCases = [
  { id: 'personal', icon: User, title: 'Personal', copy: 'IDs, property, insurance' },
  { id: 'student', icon: GraduationCap, title: 'Student', copy: 'Marksheets, certificates, fees' },
  { id: 'professional', icon: Briefcase, title: 'Professional', copy: 'Contracts, tax, licences' },
  { id: 'team', icon: Users, title: 'Small team', copy: 'Clients, approvals, roles' },
]

const categories = ['Identity', 'Education', 'Finance', 'Property', 'Medical']

export default function Onboarding() {
  const navigate = useNavigate()
  const { notify } = useUI()
  const [step, setStep] = useState(1)
  const [useCase, setUseCase] = useState('personal')
  const [category, setCategory] = useState('Identity')
  const [newCategory, setNewCategory] = useState('')

  function next() {
    if (step === TOTAL) {
      notify('Vault ready. Welcome to DocVault.')
      navigate('/app/dashboard')
      return
    }
    setStep((s) => Math.min(TOTAL, s + 1))
  }

  function back() {
    setStep((s) => Math.max(1, s - 1))
  }

  return (
    <div className="onboarding-page">
      <header className="onboarding-top">
        <Logo />
        <span className="onboarding-save">Your progress is saved automatically</span>
      </header>

      <main className="onboarding-main">
        <section className="onboarding-card">
          <div className="onboarding-head">
            <span className="eyebrow">STEP {step} · {['WELCOME', 'USE CASE', 'FIRST CATEGORY', 'FIRST DOCUMENT'][step - 1]}</span>
            <span className="onboarding-count">{step} / {TOTAL}</span>
          </div>

          <div className="onboarding-progress">
            {Array.from({ length: TOTAL }).map((_, i) => (
              <span key={i} className={i < step ? 'on' : ''} />
            ))}
          </div>

          <div className="onboarding-body" key={step}>
            {step === 1 && (
              <>
                <span className="onboarding-mark"><span className="logo-mark"><span className="logo-ring" /></span></span>
                <h1 className="serif">Welcome, Aryan.<br />Let’s set up your vault.</h1>
                <p className="onboarding-sub">It takes about two minutes. You can change everything later.</p>
                <ul className="onboarding-checks">
                  <li><Check size={13} /> Documents are encrypted before they leave your device</li>
                  <li><Check size={13} /> Dates are read from scans, so renewals never surprise you</li>
                  <li><Check size={13} /> Share with a code or link, and turn it off any time</li>
                </ul>
              </>
            )}

            {step === 2 && (
              <>
                <h1 className="serif">What will you keep here?</h1>
                <p className="onboarding-sub">We’ll suggest categories and reminder rules to match.</p>
                <div className="usecase-grid">
                  {useCases.map(({ id, icon: Icon, title, copy }) => (
                    <button
                      key={id}
                      className={`usecase-card ${useCase === id ? 'active' : ''}`}
                      onClick={() => setUseCase(id)}
                    >
                      <Icon size={17} strokeWidth={1.6} />
                      <strong>{title}</strong>
                      <span>{copy}</span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <h1 className="serif">Create your first category</h1>
                <p className="onboarding-sub">Start with one. Nested folders come later.</p>
                <div className="category-chips">
                  {categories.map((c) => (
                    <button
                      key={c}
                      className={category === c ? 'active' : ''}
                      onClick={() => setCategory(c)}
                    >
                      {c}
                    </button>
                  ))}
                  <button onClick={() => setNewCategory('Custom')}>+ Custom</button>
                </div>
                <div className="category-preview">
                  <span><span className="cat-square" /> {category}</span>
                  <small>NEW · default reminder 30 / 15 / 7 days</small>
                </div>
                <label className="field onboarding-field">
                  <input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="Name your category"
                  />
                </label>
              </>
            )}

            {step === 4 && (
              <>
                <h1 className="serif">Add your first document</h1>
                <p className="onboarding-sub">Try a passport or Aadhaar card. We’ll read the dates for you.</p>
                <div className="onboarding-drop">
                  <Upload size={18} strokeWidth={1.6} />
                  <strong>Drop a file or take a photo</strong>
                  <span>PDF, JPG, PNG, DOCX · up to 50 MB</span>
                </div>
                <div className="onboarding-upload">
                  <span className="onboarding-file-icon"><FileText size={14} /></span>
                  <div>
                    <strong>passport_scan.jpg</strong>
                    <small>1.8 MB · OCR done · suggested category Identity</small>
                  </div>
                  <div className="progress"><span style={{ width: '100%' }} /></div>
                </div>
              </>
            )}
          </div>

          <div className="onboarding-actions">
            <button className="onboarding-skip" onClick={() => (step === 1 ? navigate('/app/dashboard') : back())}>
              {step === 1 ? 'Skip setup' : 'Back'}
            </button>
            <button className="btn btn-primary onboarding-next" onClick={next}>
              {step === 1 ? 'Get started' : step === 2 ? 'Continue' : step === 3 ? 'Create and continue' : 'Review extracted fields'}
              <ArrowRight size={14} />
            </button>
          </div>
        </section>

        <p className="onboarding-foot">
          <Link to="/app/dashboard">Skip for now</Link> · Your documents stay private until you share them.
        </p>
      </main>
    </div>
  )
}
