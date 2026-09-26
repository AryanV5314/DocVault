import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  UploadCloud,
  ScanText,
  FolderOpen,
  Share2,
  ArrowRight,
  Search,
  ShieldCheck,
  Lock,
  KeyRound,
  History,
  Check,
  Sparkles,
  Home,
  GraduationCap,
  Wallet,
  Building2,
  HeartPulse,
  UserCheck,
  Users,
  ChevronDown,
} from 'lucide-react'
import Logo from '../components/Logo'

const steps = [
  {
    n: '01',
    icon: UploadCloud,
    title: 'Upload',
    copy: 'Drop a PDF, snap a photo, or forward an email. Files go straight to encrypted cloud storage.',
  },
  {
    n: '02',
    icon: ScanText,
    title: 'Extract',
    copy: 'OCR pulls names, ID numbers and expiry dates. You confirm each field before it is saved.',
  },
  {
    n: '03',
    icon: FolderOpen,
    title: 'Organize',
    copy: 'Documents land in the right category, tagged and searchable by the text inside them.',
  },
  {
    n: '04',
    icon: Share2,
    title: 'Share',
    copy: 'Send a ten-character code or a view-only link. Revoke it the moment you are done.',
  },
]

const proofPoints = [
  { value: 'Every file', label: 'PDF, JPG, PNG, DOCX up to 50 MB' },
  { value: '6 categories', label: 'Identity, education, finance, property, medical' },
  { value: '3 reminders', label: '30, 15 and 7 days before a document expires' },
  { value: '1-click revoke', label: 'Access codes and share links die instantly' },
]

const categories = [
  { name: 'Identity', count: 12, icon: Home, copy: 'Aadhaar, PAN, passport, driving licence' },
  { name: 'Education', count: 8, icon: GraduationCap, copy: 'Marksheets, degree, enrolment letters' },
  { name: 'Finance', count: 15, icon: Wallet, copy: 'Bank statements, policies, tax records' },
  { name: 'Property', count: 5, icon: Building2, copy: 'Rental agreements, deeds, utility bills' },
  { name: 'Medical', count: 7, icon: HeartPulse, copy: 'Prescriptions, reports, health insurance' },
]

const securityPoints = [
  'Encrypted before a file leaves your device',
  'Two-factor sign-in and a trusted device list',
  'View-only links with passwords and view limits',
  'Roles, approvals and a complete audit trail',
]

const faqs = [
  {
    q: 'What types of documents can I store?',
    a: 'Anything you would keep in a physical file: IDs, marksheets, insurance policies, rental agreements, medical reports, tax records and scanned letters. PDF, JPG, PNG and DOCX files are supported up to 50 MB each.',
  },
  {
    q: 'How does expiry tracking work?',
    a: 'DocVault reads expiry dates from your scans with OCR. You confirm the date once, and reminders arrive by email and in-app at 30, 15 and 7 days before it lapses — with a renewal checklist attached.',
  },
  {
    q: 'Can I share a document without an account?',
    a: 'Yes. Send a 10-character access code or a view-only link. Recipients open it in a browser without signing up, and you can add a password, a view limit, an expiry time or switch it off at any moment.',
  },
  {
    q: 'What happens when I delete a file?',
    a: 'Deleted documents stay in Trash for 30 days before they are permanently removed. Restore them with one click during that window. Previous versions of replaced documents are kept as well.',
  },
  {
    q: 'Is my data private?',
    a: 'Documents are encrypted at rest with AES-256 and in transit with TLS 1.3. Every view, share and download is logged in an audit trail you can export, and team access follows owner, admin, editor and viewer roles.',
  },
]

export default function Landing() {
  const [openFaq, setOpenFaq] = useState(0)

  useEffect(() => {
    const items = document.querySelectorAll('[data-reveal]')
    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('revealed'))
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('revealed')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px' },
    )

    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [])

  return (
    <div className="landing">
      <header className="site-header">
        <Link to="/" aria-label="DocVault home">
          <Logo />
        </Link>
        <nav className="site-nav">
          <a href="#product">Product</a>
          <a href="#categories">Categories</a>
          <a href="#security">Security</a>
          <Link to="/app/settings/billing">Pricing</Link>
        </nav>
        <div className="site-actions">
          <Link to="/login" className="signin">
            Sign in
          </Link>
          <Link to="/signup" className="btn btn-primary header-cta">
            Start your vault
          </Link>
        </div>
      </header>

      <section className="hero" id="product">
        <div className="hero-copy">
          <div className="eyebrow hero-eyebrow">Cloud-native document management</div>
          <h1 className="serif">
            Every document, <em>filed</em>,
            <br />
            found, and never
            <br />
            expired.
          </h1>
          <p className="hero-lede">
            DocVault reads your Aadhaar, passport and policies with OCR, tracks every expiry date, and
            shares files through codes you can revoke in one click.
          </p>
          <div className="hero-actions">
            <Link to="/signup" className="btn btn-primary hero-btn">
              Start your vault <ArrowRight size={14} />
            </Link>
            <a href="#how" className="btn btn-white hero-btn">
              See how it works
            </a>
          </div>
          <div className="hero-trust">AES-256 at rest · TLS 1.3 · Mumbai region</div>
        </div>

        <div className="hero-visual" aria-hidden="true">
          <div className="passport-doc">
            <div className="passport-topline">REPUBLIC OF INDIA · PASSPORT</div>
            <div className="passport-title serif">PASSPORT</div>
            <div className="passport-rule" />
            <div className="passport-body">
              <div className="passport-photo" />
              <div className="passport-fields">
                <span className="mini-label">SURNAME</span>
                <span className="mini-value">VAISHNANI</span>
                <span className="mini-label">GIVEN NAME</span>
                <span className="mini-value">ARYAN</span>
                <span className="mini-label">PASSPORT NO.</span>
                <span className="mini-value">Z 4829175</span>
                <span className="mini-label">DATE OF EXPIRY</span>
                <span className="mini-value">14 DEC 2026</span>
              </div>
            </div>

            <span className="field-outline outline-name">
              <span className="field-chip">VAISHNANI</span>
            </span>
            <span className="field-outline outline-number">
              <span className="field-chip">Z1234567</span>
            </span>
            <span className="field-outline outline-expiry">
              <span className="field-chip">14 DEC 2026</span>
            </span>
            <span className="verified-stamp">VERIFIED</span>
          </div>

          <div className="extracted-card">
            <div className="extracted-head">
              <span className="spark-badge">
                <Sparkles size={12} />
              </span>
              <span>Extracted fields</span>
            </div>
            {[
              ['SURNAME', 'Vaishnani', '99%'],
              ['PASSPORT NO.', 'Z1234567', '98%'],
              ['DATE OF EXPIRY', '14 Dec 2026', '99%'],
              ['PLACE OF ISSUE', 'Ahmedabad', '96%'],
            ].map(([label, value, conf]) => (
              <div className="extracted-row" key={label}>
                <div>
                  <span className="mini-label">{label}</span>
                  <strong>{value}</strong>
                </div>
                <span className="confidence">{conf}</span>
              </div>
            ))}
            <button className="btn btn-primary extracted-cta" tabIndex={-1}>
              <Check size={13} /> Confirm and file
            </button>
          </div>
        </div>
      </section>

      <section className="proof-strip" data-reveal>
        {proofPoints.map((point) => (
          <div className="proof-item" key={point.value}>
            <strong>{point.value}</strong>
            <span>{point.label}</span>
          </div>
        ))}
      </section>

      <section className="how" id="how">
        <div className="eyebrow" data-reveal>How it works</div>
        <h2 className="serif section-heading" data-reveal>
          From a phone photo to a filed record in
          <br />
          four steps.
        </h2>
        <div className="steps-grid">
          {steps.map((step, index) => {
            const Icon = step.icon
            return (
              <div
                className="step"
                key={step.n}
                data-reveal
                style={{ '--reveal-delay': `${index * 70}ms` }}
              >
                <div className="step-number serif">{step.n}</div>
                <span className="step-icon">
                  <Icon size={15} strokeWidth={1.7} />
                </span>
                <h3>{step.title}</h3>
                <p>{step.copy}</p>
              </div>
            )
          })}
        </div>
      </section>

      <section className="categories-band" id="categories">
        <div className="categories-head" data-reveal>
          <div>
            <div className="eyebrow">Made for real paperwork</div>
            <h2 className="serif section-heading">
              One vault for every folder
              <br />
              in your life.
            </h2>
          </div>
          <p className="categories-lede">
            Start with the categories that match your life. Every document is tagged, searchable by the text
            inside it, and has its own reminder schedule.
          </p>
        </div>

        <div className="categories-grid">
          {categories.map(({ name, count, icon: Icon, copy }, index) => (
            <Link
              to={`/app/documents/${name.toLowerCase()}`}
              className="category-card"
              key={name}
              data-reveal
              style={{ '--reveal-delay': `${index * 60}ms` }}
            >
              <span className="category-icon"><Icon size={16} strokeWidth={1.6} /></span>
              <span className="category-count">{count} documents</span>
              <strong>{name}</strong>
              <span className="category-copy">{copy}</span>
              <span className="category-link">Open category <ArrowRight size={12} /></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="features" id="features">
        <div className="eyebrow" data-reveal>Everything in the vault</div>
        <h2 className="serif section-heading" data-reveal>
          Built for the documents that cannot go
          <br />
          missing.
        </h2>

        <div className="bento">
          <article className="feature-card card-expiry" data-reveal>
            <div className="feature-copy">
              <div className="eyebrow">Expiry tracking</div>
              <h3 className="serif">Never find out a document expired at the counter.</h3>
              <p>Reminders at 30, 15 and 7 days, by email and in-app, with a renewal checklist.</p>
            </div>
            <div className="expiry-list">
              {[
                ['Passport', '41 days', 'amber'],
                ['Health policy', '25 days', 'amber'],
                ['PUC certificate', 'Expired', 'red'],
                ['Driving licence', '4 yrs', 'green'],
              ].map(([name, value, tone]) => (
                <div className="expiry-item" key={name}>
                  <span>{name}</span>
                  <span className={`pill ${tone}`}>{value}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="feature-card card-share" data-reveal style={{ '--reveal-delay': '70ms' }}>
            <div className="eyebrow">Sharing</div>
            <h3 className="serif">Codes you can revoke.</h3>
            <p>Ten random characters, a timer, one click to kill it.</p>
            <div className="code-demo">K7XQ92MD4P</div>
            <div className="code-footer">
              <span className="muted">Expires in 23 h 12 m</span>
              <span className="link-accent">Revoke</span>
            </div>
          </article>

          <article className="feature-card card-small" data-reveal>
            <div className="eyebrow">Search</div>
            <h3 className="serif">Find text inside scans.</h3>
            <p>Full-text search across every OCR-read page.</p>
            <div className="mock-search">
              <Search size={13} />
              <span>
                <span className="muted">policy</span> number 4471…
              </span>
            </div>
          </article>

          <article className="feature-card card-small" data-reveal style={{ '--reveal-delay': '70ms' }}>
            <div className="eyebrow">Security</div>
            <h3 className="serif">Two-factor and a full audit log.</h3>
            <p>Authenticator codes, device list, and every access recorded.</p>
            <div className="security-note">
              <ShieldCheck size={14} /> 2FA enabled · 3 trusted devices
            </div>
          </article>

          <article className="feature-card card-small" data-reveal style={{ '--reveal-delay': '140ms' }}>
            <div className="eyebrow">Safety net</div>
            <h3 className="serif">Versions and a 30-day trash.</h3>
            <p>Restore any earlier version or deleted file without asking anyone.</p>
            <div className="restore-row">
              <span className="muted">v3 · 28 Oct</span>
              <span className="link-accent">Restore</span>
            </div>
          </article>
        </div>
      </section>

      <section className="security-band" id="security">
        <div className="security-inner">
          <div className="security-copy" data-reveal>
            <div className="eyebrow security-eyebrow">Security &amp; privacy</div>
            <h2 className="serif">Your paperwork stays yours.</h2>
            <p>
              Documents are encrypted before they leave your device. Access codes expire on their own, and
              every view is recorded in an audit trail you can export whenever you need it.
            </p>
            <ul className="security-list">
              {securityPoints.map((point) => (
                <li key={point}><Check size={13} /> {point}</li>
              ))}
            </ul>
          </div>

          <div className="access-card" data-reveal style={{ '--reveal-delay': '90ms' }}>
            <div className="access-head">
              <span className="access-lock"><Lock size={15} /></span>
              <div>
                <strong>Passport — Aryan Vaishnani</strong>
                <span>Shared with Kavya Shah</span>
              </div>
              <span className="pill dark">View only</span>
            </div>
            <div className="access-code">K7XQ92MD4P</div>
            <div className="access-meta">
              <span>Expires in 22 hours</span>
              <span>3 of 10 views used</span>
            </div>
            <div className="progress access-progress"><span style={{ width: '30%' }} /></div>
            <div className="access-controls">
              <div><KeyRound size={13} /> Password required <span>On</span></div>
              <div><Lock size={13} /> Download blocked <span>On</span></div>
              <div><History size={13} /> Audit entry <span>Recorded</span></div>
            </div>
            <button className="btn btn-primary access-btn" type="button">Revoke access</button>
          </div>
        </div>
      </section>

      <section className="trusted">
        <div className="trusted-head" data-reveal>
          <div>
            <div className="eyebrow">For families and small teams</div>
            <h2 className="serif section-heading">
              Share the vault,
              <br />
              not the password.
            </h2>
          </div>
          <p>
            Give one person a document, not your account. Every share is scoped, timed and revocable —
            whether it goes to a family member or a colleague.
          </p>
        </div>

        <div className="trusted-grid">
          <article className="trusted-card" data-reveal>
            <span className="trusted-icon"><Users size={16} strokeWidth={1.6} /></span>
            <h3 className="serif">Family paperwork</h3>
            <p>Send an insurance policy to a parent or a rental agreement to a landlord without making them sign up.</p>
            <ul>
              <li><Check size={12} /> No account needed for recipients</li>
              <li><Check size={12} /> View-only by default</li>
              <li><Check size={12} /> Links expire on their own</li>
            </ul>
          </article>

          <article className="trusted-card" data-reveal style={{ '--reveal-delay': '90ms' }}>
            <span className="trusted-icon"><UserCheck size={16} strokeWidth={1.6} /></span>
            <h3 className="serif">Working teams</h3>
            <p>Owners, admins, editors and viewers with approvals before anything leaves the workspace.</p>
            <ul>
              <li><Check size={12} /> Roles and per-document permissions</li>
              <li><Check size={12} /> Approvals before external sharing</li>
              <li><Check size={12} /> Audit log export for compliance</li>
            </ul>
          </article>
        </div>
      </section>

      <section className="faq" id="faq">
        <div className="faq-head" data-reveal>
          <div className="eyebrow">Questions, answered</div>
          <h2 className="serif section-heading">Before you file your first document.</h2>
        </div>

        <div className="faq-list" data-reveal>
          {faqs.map((item, index) => {
            const open = openFaq === index
            return (
              <div className={`faq-item ${open ? 'open' : ''}`} key={item.q}>
                <button
                  className="faq-question"
                  onClick={() => setOpenFaq(open ? -1 : index)}
                  aria-expanded={open}
                >
                  <span>{item.q}</span>
                  <ChevronDown size={15} className="faq-chevron" />
                </button>
                <div className="faq-answer">
                  <div><p>{item.a}</p></div>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      <section className="closing-cta" data-reveal>
        <div className="eyebrow">Ready when you are</div>
        <h2 className="serif">
          Your documents deserve a <em>vault.</em>
        </h2>
        <div className="closing-actions">
          <Link to="/signup" className="btn btn-primary hero-btn">
            Start your vault <ArrowRight size={14} />
          </Link>
          <Link to="/login" className="btn btn-white hero-btn">Sign in</Link>
        </div>
        <span className="closing-note">Free for 10 GB. No card needed.</span>
      </section>

      <footer className="site-footer" id="docs">
        <Link to="/" className="footer-brand">
          <Logo size="sm" />
        </Link>
        <span className="footer-copy">© 2026 DocVault</span>
        <div className="footer-links">
          <a href="#privacy">Privacy</a>
          <a href="#terms">Terms</a>
          <Link to="/app/security">Security</Link>
          <Link to="/states">System states</Link>
          <a href="#faq">FAQ</a>
        </div>
      </footer>
    </div>
  )
}
