import { useEffect, useMemo, useState } from 'react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/motion/select'
import { Switch } from '@/components/motion/switch'
import VideoTile from '../VideoTile/VideoTile.jsx'

const SORTS = [['priority', 'Milestone ETA'], ['velocity', '30m velocity'], ['views', 'View count'], ['recent', 'Recently added']]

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
        <div className="sort-control"><span id="sort-label">Sort by</span>
          <Select value={sort} onValueChange={setSort} className="w-40 max-[700px]:w-auto max-[700px]:min-w-0 max-[700px]:flex-1">
            <SelectTrigger aria-labelledby="sort-label" className="h-[30px] pointer-coarse:h-11 rounded-sm border border-border bg-(--well) px-2 font-sans text-[11px] tracking-normal text-foreground"><SelectValue /></SelectTrigger>
            <SelectContent className="text-[11.5px] tracking-normal">
              {SORTS.map(([value, label]) => <SelectItem key={value} value={value} className="font-sans">{label}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {/* an on/off preference, so a switch rather than a button whose label flips */}
        <Switch checked={compact} onCheckedChange={setCompact} label="Compact"
          className="gap-2 [&_label]:font-mono [&_label]:text-[9px] [&_label]:uppercase [&_label]:tracking-[0.06em] [&_label]:text-(--text-3)" />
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
