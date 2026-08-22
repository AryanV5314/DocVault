import { useMemo, useState } from 'react'
import { Plus, Search, Filter, Copy, Image as ImageIcon, FileText } from 'lucide-react'
import AppShell from '../components/AppShell'
import { sharedLinks as seedLinks } from '../data'
import { useUI } from '../ui'

const tabs = [
  { label: 'Active', count: 6 },
  { label: 'Expired', count: 3 },
  { label: 'Revoked', count: 1 },
]

export default function SharedLinks() {
  const { openShare, notify } = useUI()
  const [tab, setTab] = useState('Active')
  const [query, setQuery] = useState('')
  const [permission, setPermission] = useState(false)
  const [links, setLinks] = useState(seedLinks)
  const [revoked, setRevoked] = useState([])

  const visible = useMemo(
    () =>
      links.filter((l) => {
        const q = query.toLowerCase()
        return !q || l.doc.toLowerCase().includes(q) || l.value.toLowerCase().includes(q)
      }),
    [links, query],
  )

  function revoke(id) {
    setLinks((list) => list.filter((l) => l.id !== id))
    setRevoked((list) => [...list, id])
    notify('Share link revoked')
  }

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Shared links</h1>
          <p className="page-sub">Every code and link that can open your documents, in one place.</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" onClick={() => openShare()}>
            <Plus size={14} /> New share
          </button>
        </div>
      </div>

      <div className="expiry-stats links-stats">
        <div className="expiry-stat">
          <span className="es-num">6</span>
          <span>
            <strong>Active links</strong>
            <small>2 expire within 24 hours</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num">25</span>
          <span>
            <strong>Views this week</strong>
            <small>Across all links</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num">2</span>
          <span>
            <strong>Password protected</strong>
            <small>of 6 active</small>
          </span>
        </div>
        <div className="expiry-stat">
          <span className="es-num">4</span>
          <span>
            <strong>Expired or revoked</strong>
            <small>No longer reachable</small>
          </span>
        </div>
      </div>

      <section className="panel links-panel">
        <div className="links-tabs">
          <div className="tabs">
            {tabs.map((t) => (
              <button
                key={t.label}
                className={tab === t.label ? 'active' : ''}
                onClick={() => setTab(t.label)}
              >
                {t.label} · {t.count}
              </button>
            ))}
          </div>
          <div className="links-tools">
            <label className="mini-search">
              <Search size={13} />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search links" />
            </label>
            <div className="permission-wrap">
              <button className="select-btn" onClick={() => setPermission((v) => !v)}>
                <Filter size={13} /> Permission
              </button>
              {permission && (
                <div className="mini-menu fade-up">
                  {['All permissions', 'View only', 'Can edit', 'Password protected'].map((p) => (
                    <button
                      key={p}
                      onClick={() => {
                        setPermission(false)
                        notify(`Filtered: ${p}`)
                      }}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {tab === 'Active' && (
          <>
            <div className="links-table">
              <div className="links-thead">
                <span>DOCUMENT</span>
                <span>CODE OR LINK</span>
                <span>ACCESS</span>
                <span>VIEWS</span>
                <span>EXPIRES</span>
                <span />
              </div>

              {visible.map((l) => {
                const Icon = l.type === 'jpg' ? ImageIcon : FileText
                return (
                  <div className="links-tr" key={l.id}>
                    <div className="link-doc">
                      <span className="doc-icon"><Icon size={15} strokeWidth={1.7} /></span>
                      <span>
                        <strong>{l.doc}</strong>
                        <small>{l.sub}</small>
                      </span>
                    </div>
                    <div className="link-code">
                      <span>{l.value}</span>
                      <button
                        className="icon-btn bare copy-mini"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(l.value)
                          } catch (e) {
                            /* ignore */
                          }
                          notify('Copied to clipboard')
                        }}
                      >
                        <Copy size={13} />
                      </button>
                    </div>
                    <div className="link-access">
                      <span className={`access-pill ${l.access === 'Can edit' ? 'edit' : ''}`}>{l.access}</span>
                      <span className="access-note">{l.note}</span>
                    </div>
                    <div className="link-views">
                      <span>
                        {l.views}
                        {l.viewsOf ? ` of ${l.viewsOf}` : <em> · no limit</em>}
                      </span>
                      {l.viewsOf && (
                        <span className="progress">
                          <span style={{ width: `${Math.min(100, (l.views / l.viewsOf) * 100)}%` }} />
                        </span>
                      )}
                    </div>
                    <div className={`link-expiry ${l.urgent ? 'urgent' : ''}`}>
                      <strong>{l.expires}</strong>
                      <small>{l.expiresSub}</small>
                    </div>
                    <button className="revoke-link" onClick={() => revoke(l.id)}>Revoke</button>
                  </div>
                )
              })}
            </div>

            <div className="recently-expired">
              <div className="eyebrow recently-label">RECENTLY EXPIRED</div>
              <div className="links-tr expired-row">
                <div className="link-doc">
                  <span className="doc-icon"><ImageIcon size={15} /></span>
                  <span>
                    <strong>Vehicle Insurance — Activa</strong>
                    <small>Shared with RTO agent</small>
                  </span>
                </div>
                <div className="link-code"><span>M5H3C8YB1V</span></div>
                <div className="link-access"><span className="access-pill ghost">View only</span></div>
                <div className="link-views"><span>4 of 5</span></div>
                <div className="link-expiry">
                  <strong>Expired</strong>
                  <small>28 Oct 2026</small>
                </div>
                <button className="muted-action" onClick={() => notify('Expired link deleted')}>Delete</button>
              </div>
            </div>
          </>
        )}

        {tab !== 'Active' && (
          <div className="links-empty">
            <div className="eyebrow">{tab} links</div>
            <h3 className="serif">{tab === 'Expired' ? 'Nothing live here anymore.' : 'Revoked links stay audit-logged.'}</h3>
            <p>
              {tab === 'Expired'
                ? 'Expired codes can be regenerated from any document in one click.'
                : 'Revoked access codes immediately stop working and remain visible in your security log.'}
            </p>
            <button className="btn btn-white" onClick={() => openShare()}>Create a new share</button>
          </div>
        )}
      </section>
    </AppShell>
  )
}
