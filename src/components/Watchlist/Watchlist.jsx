import { useState } from 'react'
import { Search } from 'lucide-react'
import { Drawer } from '@/components/motion/drawer'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/motion/tabs'
import { Input } from '@/components/motion/input'
import { db, removeVideo } from '../../db/db.js'
import Ask from '../shared/Ask.jsx'
import PollBadge from '../shared/PollBadge.jsx'

const haystack = video => [video.title, video.customLabel, video.channelName, ...(video.tags || [])].join(' ').toLowerCase()
const STATUSES = ['active', 'archived']

// The drawer stays mounted so it can slide out; the body mounts on each open, so search and tab
// start fresh every time.
export default function Watchlist({ open, videos, onClose, onOpen }) {
  return <Drawer open={open} onOpenChange={next => { if (!next) onClose() }} side="right" ariaLabel="Watchlist"
    className="w-[560px] max-w-full">
    <WatchlistBody videos={videos} onClose={onClose} onOpen={onOpen} />
  </Drawer>
}

function WatchlistBody({ videos, onClose, onOpen }) {
  const [query, setQuery] = useState(''), [tab, setTab] = useState('active'), [pending, setPending] = useState(null)
  const term = query.trim().toLowerCase()
  const counts = { active: 0, archived: 0 }
  videos.forEach(video => { if (video.status in counts) counts[video.status] += 1 })

  return <div className="watchlist sheet app-scope">
    <header><div><span className="eyebrow">LOCAL LIBRARY</span><h2>Watchlist</h2></div><button className="plain close" onClick={onClose} aria-label="Close watchlist">ESC</button></header>
    <Tabs value={tab} onValueChange={setTab} variant="segment" className="flex min-h-0 flex-1 flex-col">
      <div className="watch-controls">
        <TabsList aria-label="Watchlist status">
          {STATUSES.map(name => <TabsTrigger key={name} value={name}
            className="h-[26px] gap-2 px-2.5 font-mono text-[11px] tracking-[0.04em] pointer-coarse:h-11">
            {name.toUpperCase()}<span className="opacity-70 tabular-nums">{counts[name]}</span>
          </TabsTrigger>)}
        </TabsList>
        <Input aria-label="Search watchlist" type="search" value={query} onChange={setQuery} placeholder="Search title, channel, tag"
          leftIcon={<Search aria-hidden="true" />} className="min-w-0 flex-1" />
      </div>
      {STATUSES.map(name => {
        const inTab = videos.filter(video => video.status === name)
        const filtered = term ? inTab.filter(video => haystack(video).includes(term)) : inTab
        return <TabsContent key={name} value={name} className="mt-0 min-h-0 flex-1 overflow-y-auto rounded-none">
          <div className="watch-rows app-scope">
            {filtered.map(video => <div className="watch-row" key={video.videoId}>
              {video.thumbnailUrl ? <img src={video.thumbnailUrl} alt="" /> : <div className="thumb-placeholder" />}
              <button className="row-main" onClick={() => onOpen(video)}>
                <span className="row-title"><b>{video.customLabel || video.title || video.videoId}</b></span>
                <span className="row-meta">{video.channelName || 'Awaiting metadata'} <i>·</i> {video.lastViewCount?.toLocaleString() || 'No samples'}</span>
                {video.tags?.length > 0 && <span className="row-tags">{video.tags.map(tag => <i className="badge" key={tag}>{tag}</i>)}</span>}
              </button>
              <PollBadge state={video.pollState || 'idle'} interval={video.pollInterval || 60} className="self-center" />
              <div className="row-actions">
                <button onClick={() => db.videos.update(video.id, { status: name === 'active' ? 'archived' : 'active' })}>{name === 'active' ? 'ARCHIVE' : 'RESTORE'}</button>
                <button className="danger-button" onClick={() => setPending(video)}>REMOVE</button>
              </div>
            </div>)}
            {!filtered.length && <p className="watch-empty">
              {counts[name] === 0 ? `No ${name} tracks yet.` : <>Nothing here matches <b>{query.trim()}</b>.</>}
            </p>}
          </div>
        </TabsContent>
      })}
    </Tabs>
    <Ask open={pending !== null} title="Remove this track?" danger confirmLabel="Remove"
      body={pending ? `${pending.customLabel || pending.title} and its entire local history will be deleted. This cannot be undone.` : ''}
      onDone={value => { const video = pending; setPending(null); if (value && video) removeVideo(video) }} />
  </div>
}
