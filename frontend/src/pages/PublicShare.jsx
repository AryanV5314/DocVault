import { Link } from 'react-router-dom'
import {
  Clock,
  Lock,
  Eye,
  Download,
  KeyRound,
  Minus,
  Plus,
  RefreshCw,
  Maximize2,
  DownloadCloud,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react'
import Logo from '../components/Logo'

export default function PublicShare() {
  return (
    <div className="public-page">
      <header className="public-header">
        <div className="public-brand">
          <Logo />
          <span className="public-divider" />
          <span className="public-title">
            <strong>Aryan Vaishnani</strong> shared a document with you
          </span>
        </div>
        <div className="public-pills">
          <span className="pill amber big"><Clock size={12} /> Link expires in 6 days</span>
          <span className="pill outline big"><Lock size={12} /> Encrypted in transit</span>
        </div>
      </header>

      <main className="public-main">
        <section className="panel public-viewer">
          <div className="public-toolbar">
            <div className="zoom-controls">
              <button className="icon-btn"><Minus size={13} /></button>
              <span>100%</span>
              <button className="icon-btn"><Plus size={13} /></button>
              <button className="icon-btn"><RefreshCw size={13} /></button>
              <button className="icon-btn"><Maximize2 size={13} /></button>
            </div>
            <span className="public-filename">Degree Certificate — Gujarat University.pdf · Page 1 of 1</span>
            <span className="download-off"><DownloadCloud size={14} /> Download disabled by owner</span>
          </div>

          <div className="public-canvas">
            <div className="certificate">
              <div className="cert-watermarks" aria-hidden="true">
                {[14, 32, 50, 68].map((top, i) => (
                  <span key={i} style={{ top: `${top}%` }}>SHARED WITH KAVYA SHAH · DOCVAULT</span>
                ))}
              </div>
              <div className="cert-inner">
                <div className="cert-univ">GUJARAT UNIVERSITY · AHMEDABAD</div>
                <h1 className="serif">Degree Certificate</h1>
                <div className="cert-faculty">FACULTY OF ENGINEERING</div>
                <p className="cert-certify">This is to certify that</p>
                <div className="cert-name serif italic">Aryan Vaishnani</div>
                <p className="cert-line">has passed the examinations prescribed for the degree of</p>
                <div className="cert-degree">Bachelor of Engineering</div>
                <p className="cert-line">(Computer Engineering) in the <span>First Class with Distinction</span></p>
                <p className="cert-line">at the Summer Examination, 2019.</p>

                <div className="cert-seal">
                  <span>UNIVERSITY</span>
                  <span>SEAL</span>
                </div>

                <div className="cert-signatures">
                  <span>REGISTRAR</span>
                  <span>VICE-CHANCELLOR</span>
                </div>
                <div className="cert-footer">
                  ENROLMENT NO. 150170107062 · CERT. NO.
                  <br />
                  GU/BE/2019/48213
                </div>
              </div>
            </div>
          </div>
        </section>

        <aside className="public-side">
          <section className="panel public-card">
            <div className="eyebrow">SHARED BY</div>
            <div className="shared-by">
              <span className="avatar">AV</span>
              <div>
                <strong>Aryan Vaishnani</strong>
                <span><ShieldCheck size={11} /> Verified DocVault account</span>
              </div>
            </div>
          </section>

          <section className="panel public-card">
            <div className="eyebrow">WHAT YOU CAN DO</div>
            <div className="permission-row">
              <span><Eye size={14} /> View document</span>
              <span className="green-text">Allowed</span>
            </div>
            <div className="permission-row">
              <span><Download size={14} /> Download</span>
              <span className="muted">Off</span>
            </div>
            <div className="permission-row">
              <span><KeyRound size={14} /> Password</span>
              <span className="green-text">Entered</span>
            </div>
            <div className="permission-row">
              <span><Clock size={14} /> Link expires</span>
              <span className="muted">Mon, 9 Nov 2026</span>
            </div>
          </section>

          <section className="public-cta">
            <h2 className="serif">Keep your own documents just as safe</h2>
            <p>Store, track expiry dates and share with a code or link. Free for 10 GB.</p>
            <Link to="/login" className="btn btn-primary">
              Create a free vault <ArrowRight size={14} />
            </Link>
          </section>
        </aside>
      </main>

      <footer className="public-footer">
        <span><strong>Read-only view.</strong> This copy is watermarked and every view is logged for the owner.</span>
        <div>
          <a href="#report">Report this link</a>
          <a href="#privacy">Privacy</a>
          <a href="#terms">Terms</a>
        </div>
      </footer>
    </div>
  )
}
