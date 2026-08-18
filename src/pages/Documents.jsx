import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  FolderPlus,
  LayoutGrid,
  List,
  ChevronDown,
  Share2,
  Folder,
  Download,
  Tag,
  Trash2,
  X,
  Check,
  Link2,
  Image as ImageIcon,
  FileText,
  MoreVertical,
  Eye,
  PenLine,
  Star,
  History,
  ArrowRight,
} from 'lucide-react'
import AppShell from '../components/AppShell'
import { documents as seedDocs } from '../data'
import { useUI } from '../ui'

const filters = [
  { label: 'All', count: 12 },
  { label: 'Valid', count: 9 },
  { label: 'Expiring', count: 2 },
  { label: 'Expired', count: 1 },
]

const menuItems = [
  { label: 'Open', icon: Eye },
  { label: 'Rename', icon: PenLine },
  { label: 'Move to…', icon: Folder },
  { label: 'Share', icon: Share2 },
  { label: 'Download', icon: Download },
  { label: 'Add to favorites', icon: Star },
  { label: 'Version history', icon: History },
  { label: 'Move to trash', icon: Trash2, danger: true },
]

export default function Documents({ category = 'Identity' }) {
  const navigate = useNavigate()
  const { openShare, notify } = useUI()
  const [docs, setDocs] = useState(seedDocs)
  const [selected, setSelected] = useState(['aadhaar', 'passport'])
  const [openMenu, setOpenMenu] = useState(null)
  const [view, setView] = useState('list')
  const [filter, setFilter] = useState('All')
  const menuRef = useRef(null)

  useEffect(() => {
    function onDoc(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) setOpenMenu(null)
    }
    document.addEventListener('mousedown', onDoc)
    return () => document.removeEventListener('mousedown', onDoc)
  }, [])

  const visible = docs.filter((d) => {
    if (filter === 'Valid') return d.status === 'Valid'
    if (filter === 'Expiring') return d.status === 'Expiring'
    if (filter === 'Expired') return d.status === 'Expired'
    return true
  })

  function toggle(id) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  }

  function onMenu(label, doc) {
    setOpenMenu(null)
    if (label === 'Open' || label === 'Version history') {
      navigate(doc.id === 'passport' ? '/app/documents/passport' : '/app/documents')
    } else if (label === 'Share') {
      openShare({ name: doc.name, meta: `${doc.meta.split(' · ')[0]} · ${doc.size} · ${doc.category}`, type: doc.type })
    } else if (label === 'Move to trash') {
      setDocs((list) => list.filter((d) => d.id !== doc.id))
      setSelected((s) => s.filter((x) => x !== doc.id))
      notify('Moved to trash')
    } else {
      notify(`${label} — ${doc.name}`)
    }
  }

  function bulk(label) {
    if (label === 'Delete') {
      setDocs((list) => list.filter((d) => !selected.includes(d.id)))
      setSelected([])
      notify('Moved to trash')
    } else if (label === 'Share') {
      openShare()
    } else {
      notify(`${label} ${selected.length} documents`)
    }
  }

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <div className="crumbs">
            <Link to="/app/documents">Documents</Link>
            <span className="sep">›</span>
            <span>{category}</span>
          </div>
          <h1 className="page-title">{category}</h1>
          <p className="page-sub">12 documents · 38.4 MB · last changed today</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-white" onClick={() => notify('New folder created')}>
            <FolderPlus size={14} /> New folder
          </button>
          <div className="view-toggle">
            <button className={view === 'grid' ? 'active' : ''} onClick={() => setView('grid')} aria-label="Grid view">
              <LayoutGrid size={15} />
            </button>
            <button className={view === 'list' ? 'active' : ''} onClick={() => setView('list')} aria-label="List view">
              <List size={15} />
            </button>
          </div>
        </div>
      </div>

      <div className="docs-toolbar">
        <div className="filter-chips">
          {filters.map((f) => (
            <button
              key={f.label}
              className={`filter-chip ${filter === f.label ? 'active' : ''}`}
              onClick={() => setFilter(f.label)}
            >
              {f.label}
              <span>{f.count}</span>
            </button>
          ))}
        </div>
        <div className="docs-selects">
          <button className="select-btn">
            Type: All <ChevronDown size={13} />
          </button>
          <button className="select-btn">
            Sort: Recently modified <ChevronDown size={13} />
          </button>
        </div>
      </div>

      {selected.length > 0 && (
        <div className="selection-bar fade-up">
          <span className="selection-count">{selected.length} selected</span>
          {[
            ['Share', Share2],
            ['Move', Folder],
            ['Download', Download],
            ['Add tag', Tag],
            ['Delete', Trash2],
          ].map(([label, Icon]) => (
            <button
              key={label}
              className={`selection-action ${label === 'Delete' ? 'danger' : ''}`}
              onClick={() => bulk(label)}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
          <button className="selection-clear" onClick={() => setSelected([])}>
            <X size={14} /> Clear
          </button>
        </div>
      )}

      {view === 'list' ? (
        <section className="panel docs-panel">
          <div className="docs-table">
            <div className="docs-thead">
              <span className="check-cell">
                <button
                  className={`checkbox small ${selected.length === visible.length ? 'checked' : ''}`}
                  onClick={() => setSelected(selected.length === visible.length ? [] : visible.map((d) => d.id))}
                  aria-label="Select all"
                >
                  {selected.length === visible.length && <Check size={9} />}
                </button>
              </span>
              <span />
              <span>Name</span>
              <span>Tags</span>
              <span>Expiry</span>
              <span>Status</span>
              <span>Size</span>
              <span>Modified</span>
              <span />
            </div>

            {visible.map((doc) => {
              const Icon = doc.type === 'pdf' ? FileText : ImageIcon
              const isSel = selected.includes(doc.id)
              return (
                <div
                  className={`docs-tr ${isSel ? 'selected' : ''}`}
                  key={doc.id}
                  onClick={(e) => {
                    if (e.target.closest('button')) return
                    if (doc.id === 'passport') navigate('/app/documents/passport')
                  }}
                >
                  <span className="check-cell">
                    <button
                      className={`checkbox small ${isSel ? 'checked' : ''}`}
                      onClick={() => toggle(doc.id)}
                      aria-label={`Select ${doc.name}`}
                    >
                      {isSel && <Check size={9} />}
                    </button>
                  </span>
                  <span className="doc-icon">
                    <Icon size={15} strokeWidth={1.7} />
                  </span>
                  <span className="doc-name">
                    <strong>
                      {doc.name}
                      {doc.linked && <Link2 size={11} className="linked-icon" />}
                    </strong>
                    <small>{doc.meta}</small>
                  </span>
                  <span className="doc-tags">
                    {doc.tags.map((t) => (
                      <span className="tag" key={t}>
                        {t}
                      </span>
                    ))}
                  </span>
                  <span className="doc-expiry">
                    <strong>{doc.expiry}</strong>
                    {doc.expirySub && <small>{doc.expirySub}</small>}
                  </span>
                  <span>
                    <span className={`pill ${doc.status === 'Valid' ? 'green' : doc.status === 'Expiring' ? 'amber' : 'red'}`}>
                      <span className="dot" style={{ background: 'currentColor' }} />
                      {doc.status}
                    </span>
                  </span>
                  <span className="doc-meta">{doc.size}</span>
                  <span className="doc-meta">{doc.modified}</span>
                  <span className="row-menu-cell" ref={openMenu === doc.id ? menuRef : null}>
                    <button className="icon-btn bare row-more" onClick={() => setOpenMenu(openMenu === doc.id ? null : doc.id)}>
                      <MoreVertical size={15} />
                    </button>
                    {openMenu === doc.id && (
                      <div className="row-menu fade-up">
                        {menuItems.map(({ label, icon: MIcon, danger }) => (
                          <button key={label} className={danger ? 'danger' : ''} onClick={() => onMenu(label, doc)}>
                            <MIcon size={13} /> {label}
                          </button>
                        ))}
                      </div>
                    )}
                  </span>
                </div>
              )
            })}
          </div>

          <div className="docs-foot">
            <span>Showing {visible.length} of 12 documents</span>
            <div className="pagination">
              <button className="active">1</button>
              <button>2</button>
            </div>
          </div>
        </section>
      ) : (
        <div className="doc-grid">
          {visible.map((doc) => {
            const Icon = doc.type === 'pdf' ? FileText : ImageIcon
            return (
              <button
                className="doc-card"
                key={doc.id}
                onClick={() => (doc.id === 'passport' ? navigate('/app/documents/passport') : null)}
              >
                <span className={`doc-thumb large ${doc.type === 'jpg' ? 'photo' : ''}`}>
                  <span className="thumb-line w60" />
                  <span className="thumb-line w80" />
                  <span className="thumb-line w45" />
                  <span className="thumb-line w70" />
                </span>
                <span className="doc-card-row">
                  <span className="doc-icon"><Icon size={14} /></span>
                  <span className="doc-card-copy">
                    <strong>{doc.name}</strong>
                    <small>{doc.meta} · {doc.size}</small>
                  </span>
                  <span className={`pill ${doc.status === 'Valid' ? 'green' : doc.status === 'Expiring' ? 'amber' : 'red'}`}>
                    {doc.status}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </AppShell>
  )
}
