import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ScanText,
  Share2,
  Shield,
  UploadCloud,
  Car,
  HeartPulse,
  Image as ImageIcon,
  FileText,
  GraduationCap,
  Check,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { dashboardExpiries, recentDocs } from '../data'

const rowIcons = [Car, HeartPulse, ImageIcon, Car, FileText, ImageIcon, GraduationCap]

const activities = [
  {
    icon: ScanText,
    text: (
      <>
        <strong>OCR finished</strong> for Aadhaar Card — 6 fields extracted
      </>
    ),
    time: '2 MIN AGO',
    green: true,
  },
  {
    icon: Share2,
    text: (
      <>
        <strong>Share link opened</strong> — Degree certificate, view only
      </>
    ),
    time: '1 HR AGO',
  },
  {
    icon: Shield,
    text: (
      <>
        <strong>New sign-in</strong> from Chrome on Windows, Ahmedabad
      </>
    ),
    time: 'YESTERDAY',
  },
  {
    icon: UploadCloud,
    text: (
      <>
        <strong>Uploaded</strong> Bank Statement — Oct (1.1 MB)
      </>
    ),
    time: '30 OCT',
  },
]

export default function Dashboard() {
  const navigate = useNavigate()

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Good morning, Aryan.</h1>
          <p className="page-sub">
            Four documents need attention in the next 30 days. Everything else is filed and encrypted.
          </p>
        </div>
        <span className="vault-stamp">
          Vault synced
          <br />
          03 Nov 2026
        </span>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total documents</div>
          <div className="stat-value">47</div>
          <div className="stat-foot"><span className="up">+3</span> added this week</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Expiring in 30 days</div>
          <div className="stat-value amber-text">4</div>
          <div className="stat-foot">1 already expired</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active share links</div>
          <div className="stat-value">6</div>
          <div className="stat-foot">2 expire within 24 hours</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Storage used</div>
          <div className="stat-value">
            4.2<small>GB</small>
          </div>
          <div className="stat-foot">AES-256 · stored in S3 ap-south-1</div>
        </div>
      </div>

      <div className="dash-grid">
        <section className="panel">
          <div className="panel-head">
            <span className="panel-title">Document expiry</span>
            <Link to="/app/expiry" className="panel-link">
              View tracker <ArrowRight size={12} />
            </Link>
          </div>
          <div className="expiry-table">
            {dashboardExpiries.map((row, i) => {
              const Icon = rowIcons[i]
              return (
                <button
                  className="expiry-row"
                  key={row.name}
                  onClick={() => navigate(row.name.startsWith('Passport') ? '/app/documents/passport' : '/app/documents')}
                >
                  <span className="row-doc-icon">
                    <Icon size={15} strokeWidth={1.7} />
                  </span>
                  <span className="row-doc">
                    <strong>{row.name}</strong>
                    <small>{row.meta}</small>
                  </span>
                  <span className="row-category">{row.category}</span>
                  <span className="row-date">
                    <strong>{row.date}</strong>
                    <small>{row.sub}</small>
                  </span>
                  <span className={`pill ${row.status === 'Expired' ? 'red' : row.status === 'Expiring' ? 'amber' : 'green'}`}>
                    <span className="dot" style={{ background: 'currentColor' }} />
                    {row.status}
                  </span>
                  <span className="row-action">{row.action}</span>
                </button>
              )
            })}
          </div>
        </section>

        <aside className="dash-side">
          <button className="dropzone" onClick={() => navigate('/app/upload')}>
            <span className="dropzone-icon">
              <UploadCloud size={18} />
            </span>
            <strong>Drop files to upload</strong>
            <small>PDF · JPG · PNG · DOCX — up to 50 MB</small>
          </button>

          <section className="panel activity-panel">
            <div className="panel-head">
              <span className="panel-title">Recent activity</span>
            </div>
            <div className="activity-list">
              {activities.map((item, i) => {
                const Icon = item.icon
                return (
                  <div className="activity-item" key={i}>
                    <span className={`activity-icon ${item.green ? 'green' : ''}`}>
                      <Icon size={13} />
                    </span>
                    <div>
                      <p>{item.text}</p>
                      <span className="activity-time">{item.time}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </aside>
      </div>

      <section className="panel recent-panel">
        <div className="panel-head">
          <span className="panel-title">Recently added</span>
          <Link to="/app/documents" className="panel-link">
            All documents <ArrowRight size={12} />
          </Link>
        </div>
        <div className="recent-grid">
          {recentDocs.map((doc) => (
            <button className="recent-doc" key={doc.name} onClick={() => navigate('/app/documents')}>
              <span className={`doc-thumb ${doc.type === 'id' ? 'photo' : ''}`}>
                <span className="thumb-line w60" />
                <span className="thumb-line w80" />
                <span className="thumb-line w45" />
                <span className="thumb-line w70" />
                {doc.type === 'id' && <span className="thumb-photo" />}
              </span>
              <span className="recent-name">{doc.name}</span>
              <span className="recent-meta">{doc.meta}</span>
            </button>
          ))}
        </div>
      </section>
    </AppShell>
  )
}
