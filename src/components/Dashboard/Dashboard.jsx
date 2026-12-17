import { useEffect, useMemo, useState } from 'react'
import VideoTile from '../VideoTile/VideoTile.jsx'

const preference = (key, fallback) => {
  try { return localStorage.getItem(key) ?? fallback } catch { return fallback }
}

export default function Dashboard({ videos, vitals, onVitals, onAdd, onOpen, onCompare }) {
  const [sort, setSort] = useState(() => preference('velocity-desk-sort', 'priority'))
  const [compact, setCompact] = useState(() => preference('velocity-desk-density', 'compact') === 'compact')
  useEffect(() => {
    try { localStorage.setItem('velocity-desk-sort', sort) } catch { /* preferences are best effort */ }
  }, [sort])
  useEffect(() => {
    try { localStorage.setItem('velocity-desk-density', compact ? 'compact' : 'comfortable') } catch { /* preferences are best effort */ }
  }, [compact])

  const ordered = useMemo(() => [...videos].sort((a, b) => {
    if (sort === 'velocity') return (vitals[b.videoId]?.velocity ?? -1) - (vitals[a.videoId]?.velocity ?? -1)
    if (sort === 'views') return (b.lastViewCount ?? 0) - (a.lastViewCount ?? 0)
    if (sort === 'recent') return (b.addedAt ?? 0) - (a.addedAt ?? 0)
    // Keep soonest milestone ETA first, with stable order for tracks without a live estimate.
    return (vitals[a.videoId]?.eta ?? Infinity) - (vitals[b.videoId]?.eta ?? Infinity)
  }), [videos, vitals, sort])

  return <main className="dashboard" aria-label="Tracked videos">
    <header className="dashboard-toolbar">
      <div className="dashboard-summary"><h1>Tracked releases</h1><span>{videos.length} active</span></div>
      <div className="dashboard-controls">
        <label className="sort-control">Sort by<select value={sort} onChange={event => setSort(event.target.value)}>
          <option value="priority">Milestone ETA</option><option value="velocity">30m velocity</option>
          <option value="views">View count</option><option value="recent">Recently added</option>
        </select></label>
        <button type="button" className="density-toggle" aria-pressed={compact} onClick={() => setCompact(value => !value)}>
          {compact ? 'COMPACT' : 'COMFORTABLE'}
        </button>
      </div>
    </header>
    {ordered.length ? <div className={`track-list${compact ? ' is-compact' : ''}`}>
      {ordered.map((video, index) => <VideoTile key={video.videoId} video={video} index={index} compact={compact}
        onOpen={onOpen} onCompare={onCompare} onVitals={onVitals} />)}
    </div> : <section className="empty-state">
      <span className="empty-index">NO ACTIVE RELEASES</span><h2>Start a watchlist</h2>
      <p>Track YouTube releases to collect view history and compare momentum over time.</p>
      <button className="primary" type="button" onClick={onAdd}>Track a video <kbd>A</kbd></button>
    </section>}
  </main>
}
