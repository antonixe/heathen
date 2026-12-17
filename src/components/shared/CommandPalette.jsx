import { useEffect, useMemo, useRef, useState } from 'react'

export default function CommandPalette({ open, onOpenChange, items }) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const [query, setQuery] = useState('')
  const [activeIndex, setActiveIndex] = useState(0)

  const filtered = useMemo(() => {
    const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return items.filter(item => {
      const haystack = `${item.label} ${item.group || ''} ${item.keywords || ''}`.toLowerCase()
      return words.every(word => haystack.includes(word))
    })
  }, [items, query])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return undefined
    setQuery('')
    setActiveIndex(0)
    dialog.showModal()
    inputRef.current?.focus()
    return () => { if (dialog.open) dialog.close() }
  }, [open])

  useEffect(() => setActiveIndex(index => Math.min(index, Math.max(0, filtered.length - 1))), [filtered.length])

  if (!open) return null

  const select = item => {
    onOpenChange(false)
    item.onSelect()
  }
  const onKeyDown = event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex(index => filtered.length ? (index + direction + filtered.length) % filtered.length : 0)
    } else if (event.key === 'Home' && filtered.length) {
      event.preventDefault(); setActiveIndex(0)
    } else if (event.key === 'End' && filtered.length) {
      event.preventDefault(); setActiveIndex(filtered.length - 1)
    } else if (event.key === 'Enter' && filtered[activeIndex]) {
      event.preventDefault(); select(filtered[activeIndex])
    }
  }

  let renderedGroup = ''
  return <dialog ref={dialogRef} className="command-dialog"
    aria-labelledby="command-title"
    onCancel={event => { event.preventDefault(); onOpenChange(false) }}
    onMouseDown={event => { if (event.target === event.currentTarget) onOpenChange(false) }}>
    <section className="command-palette">
      <header className="command-search">
        <span aria-hidden="true">⌕</span>
        <input ref={inputRef} type="search" value={query} onChange={event => { setQuery(event.target.value); setActiveIndex(0) }}
          onKeyDown={onKeyDown} placeholder="Search actions…" aria-label="Search actions"
          aria-controls="command-results" aria-activedescendant={filtered[activeIndex] ? `command-${filtered[activeIndex].id}` : undefined} />
        <kbd>ESC</kbd>
      </header>
      <h2 id="command-title" className="sr-only">Command palette</h2>
      <div className="command-results" id="command-results" role="listbox" aria-label="Available actions">
        {filtered.map((item, index) => {
          const showGroup = item.group && item.group !== renderedGroup
          renderedGroup = item.group || ''
          return <div className="command-result-wrap" key={item.id}>
            {showGroup && <div className="command-group" aria-hidden="true">{item.group}</div>}
            <button id={`command-${item.id}`} type="button" role="option" aria-selected={activeIndex === index}
              className={`command-result${activeIndex === index ? ' is-active' : ''}`}
              onMouseEnter={() => setActiveIndex(index)} onMouseDown={event => event.preventDefault()}
              onClick={() => select(item)}>
              <span className="command-result-mark" aria-hidden="true">{item.mark || '↳'}</span>
              <span>{item.label}</span>
              {item.shortcut && <kbd>{item.shortcut}</kbd>}
            </button>
          </div>
        })}
        {!filtered.length && <p className="command-empty">No actions match “{query.trim()}”.</p>}
      </div>
      <footer className="command-hint"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>↵</kbd> run</span><span><kbd>ESC</kbd> close</span></footer>
    </section>
  </dialog>
}
