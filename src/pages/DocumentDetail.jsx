import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Star,
  PenLine,
  Download,
  Share2,
  ZoomOut,
  ZoomIn,
  RotateCw,
  Maximize2,
  ScanLine,
  Droplets,
  GitCompare,
  Sparkles,
  Image as ImageIcon,
  FileText,
  ChevronRight,
  Send,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { useUI } from '../ui'

const tabs = ['Details', 'Versions · 3', 'Activity', 'Comments · 2']

export default function DocumentDetail() {
  const { openShare, notify } = useUI()
  const navigate = useNavigate()
  const [tab, setTab] = useState('Details')
  const [fav, setFav] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [comment, setComment] = useState('')

  return (
    <AppShell>
      <div className="crumbs detail-crumbs">
        <Link to="/app/documents">Documents</Link>
        <span className="sep">›</span>
        <Link to="/app/documents/identity">Identity</Link>
        <span className="sep">›</span>
        <span>Passport — Aryan Vaishnani</span>
      </div>

      <div className="detail-head">
        <div className="detail-title-row">
          <h1 className="page-title">Passport — Aryan Vaishnani</h1>
          <span className="pill amber">Expires in 41 days</span>
        </div>
        <div className="detail-actions">
          <button className={`btn btn-white ${fav ? 'fav-on' : ''}`} onClick={() => setFav((v) => !v)}>
            <Star size={14} fill={fav ? 'currentColor' : 'none'} /> Favourite
          </button>
          <button className="btn btn-white" onClick={() => notify('Opened E-sign flow')}>
            <PenLine size={14} /> E-sign
          </button>
          <button className="btn btn-white" onClick={() => notify('Download started')}>
            <Download size={14} /> Download
          </button>
          <button
            className="btn btn-primary"
            onClick={() =>
              openShare({ name: 'Passport — Aryan Vaishnani', meta: 'JPG · 3.1 MB · Identity', type: 'jpg' })
            }
          >
            <Share2 size={14} /> Share
          </button>
        </div>
      </div>

      <div className="detail-grid">
        <section className="panel viewer">
          <div className="viewer-toolbar">
            <div className="zoom-controls">
              <button className="icon-btn bare" onClick={() => setZoom((z) => Math.max(50, z - 10))}>
                <ZoomOut size={14} />
              </button>
              <span>{zoom}%</span>
              <button className="icon-btn bare" onClick={() => setZoom((z) => Math.min(200, z + 10))}>
                <ZoomIn size={14} />
              </button>
              <button className="icon-btn bare" onClick={() => setZoom(100)}>
                <RotateCw size={14} />
              </button>
              <button className="icon-btn bare">
                <Maximize2 size={14} />
              </button>
            </div>
            <div className="viewer-tools">
              <button onClick={() => notify('Redact mode')}><ScanLine size={13} /> Redact</button>
              <button onClick={() => notify('Watermark options')}><Droplets size={13} /> Watermark</button>
              <button onClick={() => notify('Compare versions')}><GitCompare size={13} /> Compare</button>
            </div>
          </div>

          <div className="viewer-body">
            <div className="page-thumbs">
              {[1, 2, 3, 4].map((n) => (
                <button key={n} className={`page-thumb ${n === 1 ? 'active' : ''}`}>
                  <span className="thumb-line w55" />
                  <span className="thumb-line w75" />
                  <span className="thumb-line w40" />
                  <span className="thumb-num">{n}</span>
                </button>
              ))}
            </div>

            <div className="viewer-canvas scroll-thin">
              <div className="passport-render" style={{ transform: `scale(${zoom / 100})` }}>
                <div className="pr-top">REPUBLIC OF INDIA · PASSPORT</div>
                <div className="pr-title serif">PASSPORT</div>
                <div className="pr-rule" />
                <div className="pr-main">
                  <div className="pr-photo">
                    <span className="pr-head" />
                    <span className="pr-shoulders" />
                  </div>
                  <div className="pr-fields">
                    <span className="pr-label">SURNAME</span>
                    <span className="pr-value">VAISHNANI</span>
                    <span className="pr-label">GIVEN NAME</span>
                    <span className="pr-value">ARYAN</span>
                    <span className="pr-label">PASSPORT NO.</span>
                    <span className="pr-detect">Z 4829175</span>
                    <span className="pr-label">DATE OF EXPIRY</span>
                    <span className="pr-detect">14 DEC 2026</span>
                  </div>
                </div>
                <div className="pr-bottom">
                  <div>
                    <span className="pr-label">DATE OF BIRTH</span>
                    <span className="pr-value">09 MAR 1997</span>
                  </div>
                  <div>
                    <span className="pr-label">PLACE OF ISSUE</span>
                    <span className="pr-value">AHMEDABAD</span>
                  </div>
                  <div>
                    <span className="pr-label">DATE OF ISSUE</span>
                    <span className="pr-value">15 DEC 2016</span>
                  </div>
                </div>
                <div className="pr-mrz">
                  P&lt;INDVAISHNANI&lt;&lt;ARYAN&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;
                  <br />
                  Z4829175&lt;7IND9703090M2612143&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;&lt;04
                </div>
                <span className="pr-stamp">VERIFIED</span>
              </div>
            </div>
          </div>
        </section>

        <aside className="panel inspector">
          <div className="inspector-tabs">
            {tabs.map((t) => (
              <button key={t} className={tab === t ? 'active' : ''} onClick={() => setTab(t)}>
                {t}
              </button>
            ))}
          </div>

          {tab === 'Details' && (
            <div className="inspector-scroll scroll-thin">
              <div className="inspect-block">
                <div className="inspect-head">
                  <span className="field-label">AI SUMMARY</span>
                  <button className="link-accent" onClick={() => notify('Summary regenerated')}>Regenerate</button>
                </div>
                <p className="ai-summary">
                  Indian passport issued 15 Dec 2016 in Ahmedabad. Valid for 10 years, <strong>expires 14 Dec 2026</strong>.
                  Renewal needs the current passport, Aadhaar and address proof.
                </p>
              </div>

              <div className="inspect-block">
                <div className="inspect-head">
                  <span className="field-label">EXTRACTED FIELDS</span>
                  <button className="link-accent" onClick={() => notify('Field editing enabled')}>Edit</button>
                </div>
                <dl className="field-list">
                  {[
                    ['Holder', 'Aryan Vaishnani'],
                    ['Passport no.', 'Z 4829175'],
                    ['Issued', '15 Dec 2016'],
                    ['Expires', '14 Dec 2026'],
                    ['Issuer', 'Regional Passport Office, Ahmedabad'],
                    ['Custom: File no.', 'AH1075182916'],
                  ].map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>

              <div className="inspect-block">
                <div className="inspect-head">
                  <span className="field-label">TAGS</span>
                  <span className="smart-tags">Smart tags on</span>
                </div>
                <div className="review-tags">
                  {['identity', 'travel', 'government', 'renewal-due'].map((t) => (
                    <span className="tag" key={t}>{t}</span>
                  ))}
                  <button className="add-tag">+ Add tag</button>
                </div>
              </div>

              <div className="inspect-block">
                <div className="inspect-head">
                  <span className="field-label">EXPIRY REMINDERS</span>
                  <button className="link-accent" onClick={() => navigate('/app/expiry')}>Manage</button>
                </div>
                <div className="reminder-row">
                  <span className="chip-rem dark">30d</span>
                  <span className="chip-rem dark">15d</span>
                  <span className="chip-rem">7d</span>
                  <span className="chip-rem">Custom</span>
                  <span className="reminder-channels">Email · Push</span>
                </div>
              </div>

              <div className="inspect-block">
                <div className="inspect-head">
                  <span className="field-label">VERSION HISTORY</span>
                  <button className="link-accent" onClick={() => setTab('Versions · 3')}>Compare</button>
                </div>
                <div className="version-list">
                  <div className="version-item">
                    <span className="version-dot current" />
                    <div>
                      <strong>v3 · OCR corrections</strong>
                      <small>Today, 11:02 · Aryan</small>
                    </div>
                    <span className="link-accent">Current</span>
                  </div>
                  <div className="version-item">
                    <span className="version-dot" />
                    <div>
                      <strong>v2 · Re-scanned, sharper</strong>
                      <small>14 Oct 2026 · Aryan</small>
                    </div>
                    <button className="link-accent" onClick={() => notify('v2 restored')}>Restore</button>
                  </div>
                  <div className="version-item">
                    <span className="version-dot" />
                    <div>
                      <strong>v1 · Uploaded</strong>
                      <small>02 Sep 2026 · Aryan</small>
                    </div>
                    <button className="link-accent" onClick={() => notify('v1 restored')}>Restore</button>
                  </div>
                </div>
              </div>

              <div className="inspect-block linked-docs">
                <div className="field-label">LINKED DOCUMENTS</div>
                <button className="linked-row" onClick={() => navigate('/app/documents')}>
                  <span className="doc-icon"><ImageIcon size={14} /></span>
                  <span>Aadhaar Card</span>
                  <small>Identity</small>
                  <ChevronRight size={13} />
                </button>
                <button className="linked-row" onClick={() => navigate('/app/documents')}>
                  <span className="doc-icon"><FileText size={14} /></span>
                  <span>Rental Agreement — Ahmedabad</span>
                  <small>Address proof</small>
                  <ChevronRight size={13} />
                </button>
              </div>
            </div>
          )}

          {tab === 'Versions · 3' && (
            <div className="inspector-scroll">
              <div className="inspect-block">
                <div className="inspect-head">
                  <span className="field-label">VERSION HISTORY</span>
                  <button className="link-accent" onClick={() => notify('Comparing versions')}>Compare</button>
                </div>
                <div className="version-list">
                  {[
                    ['v3 · OCR corrections', 'Today, 11:02 · Aryan', true],
                    ['v2 · Re-scanned, sharper', '14 Oct 2026 · Aryan', false],
                    ['v1 · Uploaded', '02 Sep 2026 · Aryan', false],
                  ].map(([title, meta, current]) => (
                    <div className="version-item" key={title}>
                      <span className={`version-dot ${current ? 'current' : ''}`} />
                      <div>
                        <strong>{title}</strong>
                        <small>{meta}</small>
                      </div>
                      {current ? <span className="link-accent">Current</span> : <button className="link-accent" onClick={() => notify(`${title} restored`)}>Restore</button>}
                    </div>
                  ))}
                </div>
              </div>
              <div className="inspect-block">
                <div className="field-label">STORED COPIES</div>
                <p className="ai-summary">Original resolution is kept for every version. Restoring never deletes the newer copy.</p>
              </div>
            </div>
          )}

          {tab === 'Activity' && (
            <div className="inspector-scroll">
              {[
                ['OCR corrections saved', 'Today · 11:02 · Aryan'],
                ['Passport share link opened', 'Today · 07:41 · Kavya Shah'],
                ['Document viewed', 'Yesterday · 18:20 · Aryan'],
                ['Expiry reminder sent', '30 Oct · 08:00 · System'],
                ['File uploaded', '02 Sep 2026 · Aryan'],
              ].map(([title, meta]) => (
                <div className="activity-log" key={title}>
                  <span className="dot" style={{ background: 'var(--accent)' }} />
                  <div>
                    <strong>{title}</strong>
                    <small>{meta}</small>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'Comments · 2' && (
            <div className="comments-pane">
              <div className="comment">
                <span className="avatar amber">KS</span>
                <div>
                  <strong>Kavya Shah <small>10:42</small></strong>
                  <p>Expiry date matches the passport MRZ. I’ve tagged it renewal-due.</p>
                </div>
              </div>
              <div className="comment">
                <span className="avatar">AV</span>
                <div>
                  <strong>Aryan Vaishnani <small>11:05</small></strong>
                  <p>Updated the expiry field after the re-scan. Ready to share with the agent.</p>
                </div>
              </div>
              <div className="comment-input">
                <input
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Write a comment, @ to mention"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && comment.trim()) {
                      notify('Comment posted')
                      setComment('')
                    }
                  }}
                />
                <button
                  onClick={() => {
                    if (comment.trim()) {
                      notify('Comment posted')
                      setComment('')
                    }
                  }}
                >
                  <Send size={14} />
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </AppShell>
  )
}
