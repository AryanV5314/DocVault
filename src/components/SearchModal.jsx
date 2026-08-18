import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  Bookmark,
  Clock,
  Share2,
  FileText,
  Image as ImageIcon,
  Sparkles,
  Star,
  Users,
  Share,
  CalendarClock,
} from 'lucide-react'
import { useUI } from '../ui'

const results = [
  {
    id: 'passport',
    name: 'Passport — Aryan Vaishnani',
    meta: 'Identity · JPG · 1.8 MB · matched in file name and OCR text',
    badge: 'Expires 14 Dec',
    tone: 'amber',
    type: 'jpg',
  },
  {
    id: 'rental',
    name: 'Rental Agreement — Ahmedabad',
    meta: '…tenant shall furnish a copy of passport and Aadhaar for police verification…',
    meta2: 'Property · PDF · page 4 of 9 · OCR match',
    badge: 'Valid',
    tone: 'green',
    type: 'pdf',
    snippet: true,
  },
  {
    id: 'health',
    name: 'Health Insurance Policy',
    meta: '…proof of identity: Aadhaar, passport, voter ID or driving licence…',
    meta2: 'Medical · PDF · page 11 of 24 · OCR match',
    badge: 'Expires 28 Nov',
    tone: 'amber',
    type: 'pdf',
    snippet: true,
  },
]

const saved = [
  { label: 'Expiring in 30 days', icon: Clock },
  { label: 'Identity · all owners', icon: Bookmark },
  { label: 'Shared this month', icon: Share },
  { label: 'Favourites with OCR text', icon: Star },
]

export default function SearchModal({ onClose }) {
  const [query, setQuery] = useState('passport')
  const [selected, setSelected] = useState(0)
  const navigate = useNavigate()
  const { openShare, notify } = useUI()
  const inputRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
    function onKey(e) {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setSelected((s) => Math.min(s + 1, filtered.length - 1))
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setSelected((s) => Math.max(s - 1, 0))
      }
      if (e.key === 'Enter' && filtered[0]) {
        const target = filtered[selected] || filtered[0]
        onClose()
        navigate(target.id === 'rental' || target.id === 'health' ? '/app/documents' : '/app/documents/passport')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return results
    return results.filter((r) => (r.name + ' ' + r.meta + ' ' + (r.meta2 || '')).toLowerCase().includes(q))
  }, [query])

  return (
    <div className="modal-overlay search-overlay" onMouseDown={onClose}>
      <div className="search-wrap" onMouseDown={(e) => e.stopPropagation()}>
        <div className="search-modal fade-up">
          <div className="search-input-row">
            <Search size={18} className="muted" />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setSelected(0)
              }}
              placeholder="Search documents, OCR text, tags…"
            />
            <kbd>esc</kbd>
          </div>

          <div className="search-filters">
            <button className="chip-filter active">All</button>
            {['Type', 'Category', 'Date', 'Tag', 'Expiry status', 'Owner'].map((f) => (
              <button key={f} className="chip-filter">
                {f}
              </button>
            ))}
            <button className="save-search" onClick={() => notify('Search saved')}>
              <Bookmark size={13} /> Save search
            </button>
          </div>

          <div className="search-scroll scroll-thin">
            <div className="search-section-label">
              DOCUMENTS <span className="dot-sep">·</span> {filtered.length} {filtered.length === 1 ? 'MATCH' : 'MATCHES'}
            </div>

            {filtered.map((r, i) => {
              const Icon = r.type === 'pdf' ? FileText : ImageIcon
              return (
                <button
                  key={r.id}
                  className={`search-result ${selected === i ? 'selected' : ''}`}
                  onMouseEnter={() => setSelected(i)}
                  onClick={() => {
                    onClose()
                    navigate(r.id === 'passport' ? '/app/documents/passport' : '/app/documents')
                  }}
                >
                  <span className="result-icon">
                    <Icon size={15} />
                  </span>
                  <span className="result-body">
                    <span className="result-name">{r.name}</span>
                    {r.snippet ? (
                      <>
                        <span className="result-snippet">
                          {r.meta.split('passport').map((part, idx, arr) => (
                            <span key={idx}>
                              {part}
                              {idx < arr.length - 1 && <mark>passport</mark>}
                            </span>
                          ))}
                        </span>
                        <span className="result-meta2">{r.meta2}</span>
                      </>
                    ) : (
                      <span className="result-meta">{r.meta}</span>
                    )}
                  </span>
                  <span className={`pill ${r.tone}`}>{r.badge}</span>
                </button>
              )
            })}

            {filtered.length === 0 && (
              <div className="search-empty">
                <Sparkles size={20} />
                <strong>No matches for “{query}”</strong>
                <span>Try a document type, a tag, or a line of text from a scan.</span>
              </div>
            )}

            <div className="search-section-label actions-label">ACTIONS</div>
            <button
              className="search-action"
              onClick={() => {
                onClose()
                openShare()
              }}
            >
              <span className="result-icon">
                <Share2 size={15} />
              </span>
              <span className="result-body">
                <span className="result-name">Share “Passport — Aryan Vaishnani”</span>
                <span className="result-meta">Generate a 10-character access code or restricted link</span>
              </span>
              <kbd className="kbd-inline">⌘ S</kbd>
            </button>

            <div className="search-section-label actions-label">RECENT SEARCHES</div>
            <button className="recent-search" onClick={() => setQuery('expiry:next30days category:identity')}>
              <Clock size={14} /> expiry:next30days category:identity
            </button>
          </div>

          <div className="search-footer">
            <span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
            <span><kbd>Enter</kbd> Open</span>
            <span><kbd>⌘ Enter</kbd> Open in new tab</span>
            <span><kbd>Tab</kbd> Add filter</span>
            <span className="search-footer-note">Searches inside scanned text (OCR) too</span>
          </div>
        </div>

        <aside className="saved-searches">
          <div className="eyebrow">SAVED SEARCHES</div>
          {saved.map(({ label, icon: Icon }) => (
            <button
              key={label}
              onClick={() => {
                if (label.startsWith('Expiring')) navigate('/app/expiry')
                else if (label.startsWith('Identity')) navigate('/app/documents/identity')
                else navigate('/app/shared')
                onClose()
              }}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
          <div className="saved-note">
            <Users size={13} /> Shared team searches appear here too.
          </div>
          <div className="saved-note">
            <CalendarClock size={13} /> Try “expiry:next30days”.
          </div>
        </aside>
      </div>
    </div>
  )
}
