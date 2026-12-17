import { useRef, useState } from 'react'
import { db, removeVideo } from '../../db/db.js'
import Ask from '../shared/Ask.jsx'
import { useModalBehavior } from '../../hooks/useModalBehavior.js'

const haystack = video => [video.title, video.customLabel, video.channelName, ...(video.tags || [])].join(' ').toLowerCase()

export default function Watchlist({ videos, onClose, onOpen }) {
  const dialogRef = useRef(null)
  const [query, setQuery] = useState(''), [tab, setTab] = useState('active'), [pending, setPending] = useState(null)
  useModalBehavior(dialogRef, onClose)
  const term = query.trim().toLowerCase()
  const inTab = videos.filter(video => video.status === tab)
  const filtered = term ? inTab.filter(video => haystack(video).includes(term)) : inTab
  const counts = { active: 0, archived: 0 }
  videos.forEach(video => { if (video.status in counts) counts[video.status] += 1 })

  return <div className="overlay" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section ref={dialogRef} className="modal watchlist" role="dialog" aria-modal="true" aria-labelledby="watchlist-title" tabIndex="-1">
      <header><div><span className="eyebrow">LOCAL LIBRARY</span><h2 id="watchlist-title">Watchlist</h2></div><button className="plain close" onClick={onClose} aria-label="Close watchlist">ESC</button></header>
      <div className="watch-controls">
        <div className="segmented" role="tablist" aria-label="Watchlist status" onKeyDown={event => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const next = event.key === 'Home' ? 'active' : event.key === 'End' ? 'archived' : tab === 'active' ? 'archived' : 'active'
          setTab(next)
          event.currentTarget.querySelector(`[data-tab="${next}"]`)?.focus()
        }}>
          {['active', 'archived'].map(name => <button key={name} id={`watch-tab-${name}`} data-tab={name} role="tab"
            aria-selected={tab === name} aria-controls="watchlist-results" tabIndex={tab === name ? 0 : -1}
            className={tab === name ? 'active' : ''} onClick={() => setTab(name)}>
            {name.toUpperCase()}<i>{counts[name]}</i>
          </button>)}
        </div>
        <input aria-label="Search watchlist" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search title, channel, tag" />
      </div>
      <div className="watch-rows" role="tabpanel" id="watchlist-results" aria-labelledby={`watch-tab-${tab}`} tabIndex="0">
        {filtered.map(video => <div className="watch-row" key={video.videoId}>
          {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" /> : <div className="thumb-placeholder" />}
          <button className="row-main" onClick={() => onOpen(video)}>
            <span className="row-title"><i className={`status-dot ${video.pollState || 'idle'}`} role="img" aria-label={`Polling ${video.pollState || 'idle'}`} /><b>{video.customLabel || video.title || video.videoId}</b></span>
            <span className="row-meta">{video.channelName || 'Awaiting metadata'} <i>·</i> {video.lastViewCount?.toLocaleString() || 'No samples'}</span>
            {video.tags?.length > 0 && <span className="row-tags">{video.tags.map(tag => <i className="badge" key={tag}>{tag}</i>)}</span>}
          </button>
          <div className="row-actions">
            <button onClick={() => db.videos.update(video.id, { status: tab === 'active' ? 'archived' : 'active' })}>{tab === 'active' ? 'ARCHIVE' : 'RESTORE'}</button>
            <button className="danger-button" onClick={() => setPending(video)}>REMOVE</button>
          </div>
        </div>)}
        {!filtered.length && <p className="watch-empty">
          {counts[tab] === 0 ? `No ${tab} tracks yet.` : <>Nothing here matches <b>{query.trim()}</b>.</>}
        </p>}
      </div>
      {pending && <Ask title="Remove this track?" danger confirmLabel="Remove"
        body={`${pending.customLabel || pending.title} and its entire local history will be deleted. This cannot be undone.`}
        onDone={value => { setPending(null); if (value) removeVideo(pending) }} />}
    </section>
  </div>
}
