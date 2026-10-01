import { useState } from 'react'
import { Trash2, RotateCcw, FileText, Image as ImageIcon } from 'lucide-react'
import AppShell from '../components/AppShell'
import { useUI } from '../ui'

const seed = [
  { name: 'Old Rental Agreement 2024.pdf', meta: 'Deleted 2 days ago · 1.2 MB', left: '28 days left', type: 'pdf' },
  { name: 'Scan_0213.jpg', meta: 'Deleted 24 days ago · 3.4 MB', left: '6 days left', type: 'jpg' },
  { name: 'Duplicate — PAN Card (1).jpg', meta: 'Deleted 29 days ago · 0.8 MB', left: 'Purges tomorrow', type: 'jpg' },
]

export default function Trash() {
  const { notify } = useUI()
  const [items, setItems] = useState(seed)

  return (
    <AppShell>
      <div className="page-head">
        <div>
          <h1 className="page-title">Trash</h1>
          <p className="page-sub">Deleted documents stay here for 30 days before they are purged forever.</p>
        </div>
        <div className="page-actions">
          <button
            className="btn btn-white"
            onClick={() => {
              setItems([])
              notify('Trash emptied')
            }}
          >
            <Trash2 size={14} /> Empty trash
          </button>
        </div>
      </div>

      <section className="panel trash-page-panel">
        <div className="panel-head">
          <span className="panel-title">Deleted · {items.length}</span>
          <span className="muted trash-page-hint">Restore any file, or let it purge automatically.</span>
        </div>

        {items.map((item) => {
          const Icon = item.type === 'pdf' ? FileText : ImageIcon
          return (
            <div className="trash-page-row" key={item.name}>
              <span className="session-icon"><Icon size={16} /></span>
              <div className="trash-page-copy">
                <strong>{item.name}</strong>
                <small>{item.meta}</small>
              </div>
              <span className={`trash-page-meta ${item.left === 'Purges tomorrow' ? 'urgent' : ''}`}>{item.left}</span>
              <div className="trash-page-actions">
                <button
                  className="btn btn-white btn-sm"
                  onClick={() => {
                    setItems((list) => list.filter((x) => x.name !== item.name))
                    notify('Document restored')
                  }}
                >
                  <RotateCcw size={12} /> Restore
                </button>
                <button
                  className="trash-page-delete"
                  onClick={() => {
                    setItems((list) => list.filter((x) => x.name !== item.name))
                    notify('Document deleted permanently')
                  }}
                >
                  Delete forever
                </button>
              </div>
            </div>
          )
        })}

        {items.length === 0 && (
          <div className="trash-empty">
            <Trash2 size={20} />
            <strong>Trash is empty.</strong>
            <span>Deleted documents will appear here for 30 days.</span>
          </div>
        )}
      </section>
    </AppShell>
  )
}
