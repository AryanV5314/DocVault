import { Link } from 'react-router-dom'
import {
  UploadCloud,
  ScanText,
  FolderOpen,
  Share2,
  ArrowRight,
  Search,
  ShieldCheck,
  RotateCcw,
  Lock,
  Check,
  Sparkles,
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

const stack = [
  { name: 'S3', copy: 'Encrypted document storage', accent: true },
  { name: 'LAMBDA', copy: 'OCR and reminder jobs' },
  { name: 'RDS', copy: 'Metadata and audit log' },
  { name: 'SES', copy: 'Expiry notifications' },
  { name: 'AMPLIFY', copy: 'Web app hosting' },
  { name: 'TERRAFORM', copy: 'Reproducible infrastructure' },
]

export default function Landing() {
  return (
    <div className="landing">
      <header className="site-header">
        <Link to="/" aria-label="DocVault home">
          <Logo />
        </Link>
        <nav className="site-nav">
          <a href="#product">Product</a>
          <a href="#security">Security</a>
          <Link to="/app/settings/billing">Pricing</Link>
          <a href="#docs">Docs</a>
        </nav>
        <div className="site-actions">
          <Link to="/login" className="signin">
            Sign in
          </Link>
          <Link to="/login" className="btn btn-primary header-cta">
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
            <Link to="/login" className="btn btn-primary hero-btn">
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

      <section className="how" id="how">
        <div className="eyebrow">How it works</div>
        <h2 className="serif section-heading">
          From a phone photo to a filed record in
          <br />
          four steps.
        </h2>
        <div className="steps-grid">
          {steps.map((step) => {
            const Icon = step.icon
            return (
              <div className="step" key={step.n}>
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

      <section className="features" id="feature-grid">
        <div className="eyebrow">Everything in the vault</div>
        <h2 className="serif section-heading">
          Built for the documents that cannot go
          <br />
          missing.
        </h2>

        <div className="bento">
          <article className="feature-card card-expiry">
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

          <article className="feature-card card-share">
            <div className="eyebrow">Sharing</div>
            <h3 className="serif">Codes you can revoke.</h3>
            <p>Ten random characters, a timer, one click to kill it.</p>
            <div className="code-demo">K7XQ92MD4P</div>
            <div className="code-footer">
              <span className="muted">Expires in 23 h 12 m</span>
              <span className="link-accent">Revoke</span>
            </div>
          </article>

          <article className="feature-card card-small">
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

          <article className="feature-card card-small">
            <div className="eyebrow">Security</div>
            <h3 className="serif">Two-factor and a full audit log.</h3>
            <p>Authenticator codes, device list, and every access recorded.</p>
            <div className="security-note">
              <ShieldCheck size={14} /> 2FA enabled · 3 trusted devices
            </div>
          </article>

          <article className="feature-card card-small">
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

      <section className="architecture" id="security">
        <div className="architecture-inner">
          <div className="architecture-copy">
            <div className="eyebrow arch-eyebrow">Architecture</div>
            <h2 className="serif">Local-first. Cloud-identical.</h2>
            <p>
              The same service interfaces run on your laptop and on AWS. Swap MinIO for S3 and Mailhog for
              SES without touching application code.
            </p>
          </div>
          <div className="stack-grid">
            {stack.map((item) => (
              <div className={`stack-card ${item.accent ? 'accent' : ''}`} key={item.name}>
                <span className="stack-name">{item.name}</span>
                <span className="stack-copy">{item.copy}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="closing-cta">
        <div className="eyebrow">Ready when you are</div>
        <h2 className="serif">
          Your documents deserve a <em>vault.</em>
        </h2>
        <Link to="/login" className="btn btn-primary hero-btn">
          Start your vault <ArrowRight size={14} />
        </Link>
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
          <a href="#contact">Contact</a>
        </div>
      </footer>
    </div>
  )
}
