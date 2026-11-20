import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Check, Loader2, Plus, Save, Trash2, X } from 'lucide-react'

/**
 * Shared editor for text, Word and Excel documents.
 *
 * `loader` returns the editor state from either the owner API or a public
 * share, and `saver` posts the edited content back. The parent decides where
 * the editor lives; every save creates a new version on the server.
 */
export default function DocumentEditor({
  title,
  subtitle,
  loader,
  saver,
  onClose,
  onSaved,
  embedded = false,
}) {
  const [state, setState] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState('')
  const [text, setText] = useState('')
  const [paragraphs, setParagraphs] = useState([])
  const [sheets, setSheets] = useState([])
  const [activeSheet, setActiveSheet] = useState(0)
  const loaderRef = useRef(loader)

  useEffect(() => {
    let live = true
    setLoading(true)
    loaderRef.current()
      .then((data) => {
        if (!live) return
        setState(data)
        setText(data?.text || '')
        setParagraphs(data?.paragraphs || [])
        setSheets(data?.sheets || [])
        setActiveSheet(0)
      })
      .catch((err) => live && setError(err.message || 'Could not open the editor.'))
      .finally(() => live && setLoading(false))
    return () => {
      live = false
    }
  }, [])

  const kind = state?.kind
  const editable = Boolean(state?.editable)
  const dirty = useMemo(() => {
    if (!state || !editable) return false
    if (kind === 'text') return text !== (state.text || '')
    if (kind === 'docx') return JSON.stringify(paragraphs) !== JSON.stringify(state.paragraphs || [])
    if (kind === 'xlsx') return JSON.stringify(sheets) !== JSON.stringify(state.sheets || [])
    return false
  }, [state, editable, kind, text, paragraphs, sheets])

  function updateCell(rowIndex, columnIndex, value) {
    setSheets((current) =>
      current.map((sheet, sheetIndex) => {
        if (sheetIndex !== activeSheet) return sheet
        const rows = sheet.rows.map((row, r) =>
          r === rowIndex ? row.map((cell, c) => (c === columnIndex ? value : cell)) : row,
        )
        return { ...sheet, rows }
      }),
    )
  }

  function addRow() {
    setSheets((current) =>
      current.map((sheet, sheetIndex) => {
        if (sheetIndex !== activeSheet) return sheet
        const width = Math.max(1, sheet.rows[0]?.length || 1)
        return { ...sheet, rows: [...sheet.rows, Array(width).fill('')] }
      }),
    )
  }

  function addColumn() {
    setSheets((current) =>
      current.map((sheet, sheetIndex) => {
        if (sheetIndex !== activeSheet) return sheet
        return {
          ...sheet,
          rows: sheet.rows.length
            ? sheet.rows.map((row) => [...row, ''])
            : [['']],
        }
      }),
    )
  }

  function addParagraph() {
    setParagraphs((current) => [...current, ''])
  }

  async function save() {
    if (!editable) return
    setSaving(true)
    setError('')
    setSaved('')
    try {
      const payload =
        kind === 'docx'
          ? { paragraphs }
          : kind === 'xlsx'
            ? { sheets }
            : { text }
      const result = await saver(payload)
      setState((current) => ({ ...current, ...payload }))
      setSaved(result?.message || 'Saved as a new version.')
      onSaved?.(result)
    } catch (err) {
      setError(err.message || 'Could not save your changes.')
    } finally {
      setSaving(false)
    }
  }

  const sheet = sheets[activeSheet]
  const rows = sheet?.rows || []
  const columns = Math.max(1, ...rows.map((row) => row.length))

  return (
    <div className={`doc-editor ${embedded ? 'embedded' : ''}`}>
      <div className="editor-head">
        <div>
          <span className="editor-kicker">Content editor</span>
          <h2 className="serif">{title || state?.original_filename || 'Edit document'}</h2>
          <p>{subtitle || 'Changes are saved as a new version — earlier versions stay restorable.'}</p>
        </div>
        {onClose && (
          <button className="icon-btn bare close-btn" onClick={onClose} aria-label="Close editor">
            <X size={17} />
          </button>
        )}
      </div>

      {loading && (
        <div className="editor-state">
          <Loader2 size={17} className="spin" /> Opening the document…
        </div>
      )}

      {!loading && state && !editable && (
        <div className="editor-state">
          <AlertCircle size={17} />
          {state.message || 'This document cannot be edited in the browser.'}
        </div>
      )}

      {!loading && editable && (
        <>
          {error && (
            <div className="upload-error" role="alert">
              <AlertCircle size={15} /> {error}
            </div>
          )}
          {saved && (
            <div className="editor-saved" role="status">
              <Check size={15} /> {saved}
            </div>
          )}

          {kind === 'text' && (
            <textarea
              className="editor-textarea mono"
              value={text}
              onChange={(event) => setText(event.target.value)}
              spellCheck={false}
              aria-label="Document text"
            />
          )}

          {kind === 'docx' && (
            <div className="editor-paragraphs">
              {paragraphs.length === 0 && (
                <p className="editor-hint">This document has no paragraphs yet. Add the first one below.</p>
              )}
              {paragraphs.map((paragraph, index) => (
                <div className="editor-para" key={index}>
                  <span className="editor-para-number mono">{index + 1}</span>
                  <textarea
                    value={paragraph}
                    onChange={(event) =>
                      setParagraphs((current) =>
                        current.map((item, i) => (i === index ? event.target.value : item)),
                      )
                    }
                    rows={2}
                    aria-label={`Paragraph ${index + 1}`}
                  />
                  <button
                    className="icon-btn bare"
                    onClick={() => setParagraphs((current) => current.filter((_, i) => i !== index))}
                    aria-label={`Remove paragraph ${index + 1}`}
                    title="Remove paragraph"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
              <button className="btn btn-white btn-sm" type="button" onClick={addParagraph}>
                <Plus size={13} /> Add paragraph
              </button>
              <p className="editor-hint">
                Paragraph styles and tables are preserved. Inline character formatting inside an
                edited paragraph may reset to the document default.
              </p>
            </div>
          )}

          {kind === 'xlsx' && (
            <div className="editor-workbook">
              <div className="editor-sheet-tabs">
                {sheets.map((item, index) => (
                  <button
                    key={item.name}
                    className={`editor-sheet-tab ${index === activeSheet ? 'active' : ''}`}
                    onClick={() => setActiveSheet(index)}
                  >
                    {item.name}
                  </button>
                ))}
              </div>
              <div className="editor-grid-wrap">
                <table className="editor-grid">
                  <tbody>
                    {rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        <th className="editor-row-number mono">{rowIndex + 1}</th>
                        {Array.from({ length: columns }).map((_, columnIndex) => (
                          <td key={columnIndex}>
                            <input
                              className="editor-cell"
                              value={row[columnIndex] ?? ''}
                              onChange={(event) =>
                                updateCell(rowIndex, columnIndex, event.target.value)
                              }
                              aria-label={`Row ${rowIndex + 1}, column ${columnIndex + 1}`}
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="editor-sheet-actions">
                <button className="btn btn-white btn-sm" type="button" onClick={addRow}>
                  <Plus size={13} /> Add row
                </button>
                <button className="btn btn-white btn-sm" type="button" onClick={addColumn}>
                  <Plus size={13} /> Add column
                </button>
                <span className="editor-hint">Formulas, untouched cells and formatting are preserved.</span>
              </div>
            </div>
          )}

          <div className="editor-foot">
            <span className="editor-note">
              {state.truncated
                ? 'Large document: only the first part is shown and saving will drop the rest. Download it instead.'
                : dirty
                  ? 'Unsaved changes'
                  : 'No changes yet'}
            </span>
            <div className="editor-foot-actions">
              {onClose && (
                <button className="btn btn-white" type="button" onClick={onClose} disabled={saving}>
                  Cancel
                </button>
              )}
              <button
                className="btn btn-primary"
                type="button"
                onClick={save}
                disabled={saving || !dirty}
              >
                {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
                {saving ? 'Saving…' : 'Save as new version'}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
