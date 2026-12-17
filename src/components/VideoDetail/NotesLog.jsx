import { useState } from 'react'
import { db } from '../../db/db.js'
import SidebarSection from './SidebarSection.jsx'

export default function NotesLog({ videoId, notes }) {
  const [body, setBody] = useState('')
  const save = async () => { if (!body.trim()) return; await db.notes.add({ videoId, timestamp: Date.now(), body: body.trim() }); setBody('') }
  return <SidebarSection id="notes" title="NOTES" className="notes-section"
    meta={notes.length > 0 && <span className="section-meta">{notes.length}</span>}>
    <textarea rows="3" value={body} aria-label="New note" onChange={event => setBody(event.target.value)}
      onKeyDown={event => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') save() }} placeholder="Add chart context" />
    <span className="field-hint">Cmd/Ctrl + Enter to save</span>
    <div className="notes-list">{notes.slice().reverse().map(note => <article key={note.id}><time>{new Date(note.timestamp).toLocaleString()}</time><p>{note.body}</p></article>)}</div>
  </SidebarSection>
}
