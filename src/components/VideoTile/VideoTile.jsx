import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Archive, Eye, GitCompareArrows, Pause, Play, Tag, Target, Trash2 } from 'lucide-react'
import { NumberTicker } from '@/components/motion/number-ticker'
import { Sparkline } from '@/components/charts/sparkline'
import { Collapsible, CollapsibleContent } from '@/components/motion/collapsible'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/motion/dropdown-menu'
import { db, removeVideo } from '../../db/db.js'
import { detectBatchFlush, getAllVelocityWindows, getTimeToMilestone, hasEnoughHistory } from '../../utils/velocity.js'
import { getMilestoneProbability } from '../../utils/probability.js'
import { currentMilestone } from '../../utils/markets.js'
import { age, metric } from '../../utils/format.js'
import Ask from '../shared/Ask.jsx'
import PollBadge from '../shared/PollBadge.jsx'

const SPARK_SAMPLES = 30
const TREND_COLOR = { up: 'var(--up)', down: 'var(--down)', flat: 'var(--text-3)' }
const ITEM = 'h-8 gap-2 text-[12.5px] [&_svg]:size-3.5 [&_svg]:text-(--text-4)'

function RowSparkline({ points, height }) {
  const { values, trend, batches } = useMemo(() => {
    const recent = points.slice(-SPARK_SAMPLES)
    const values = recent.map(point => point.velocityPerMin ?? 0)
    const tail = values.slice(-3)
    const trend = tail.at(-1) > tail[0] ? 'up' : tail.at(-1) < tail[0] ? 'down' : 'flat'
    return { values, trend, batches: detectBatchFlush(recent).length }
  }, [points])
  // the count column already explains the wait; this sits in an 88px slot, so keep it to a glyph
  if (values.length < 2) return <div className="spark-empty">—</div>
  // beUI's sparkline draws no point markers, so a batch flush in the window gets a corner flag
  // instead of the old per-point circles; the log and detail chart still mark each one.
  return <div className="relative">
    <Sparkline data={values} height={height} color={TREND_COLOR[trend]} strokeWidth={1.25}
      label={`Velocity, last ${values.length} samples, trending ${trend}${batches ? `, ${batches} batch flush${batches === 1 ? '' : 'es'}` : ''}`} />
    {batches > 0 && <span className="absolute -top-0.5 right-0 size-1.5 rounded-full border border-(--batch)" title={`${batches} batch flush${batches === 1 ? '' : 'es'} in the last ${values.length} samples`} />}
  </div>
}


export default function VideoTile({ video, index, compact = false, onOpen, onCompare, onVitals }) {
  const points = useLiveQuery(() => db.datapoints.where('videoId').equals(video.videoId).sortBy('timestamp'), [video.videoId], [])
  const milestones = useLiveQuery(() => db.milestones.where('videoId').equals(video.videoId).toArray(), [video.videoId], [])
  const milestone = currentMilestone(milestones)
  const [expanded, setExpanded] = useState(false), [ask, setAsk] = useState(null)
  const [, tick] = useState(0)
  const menuButtonRef = useRef(null)
  const detailsId = useId()

  useEffect(() => { const timer = setInterval(() => tick(value => value + 1), 1000); return () => clearInterval(timer) }, [])

  const latest = points.at(-1), first = points[0]
  // the 1s tick above only refreshes the countdown text — without this the whole model would be
  // refitted 60x a minute, which is ~30ms a pass once a few days of history have piled up
  const { windows, estimate, probability } = useMemo(() => ({
    windows: getAllVelocityWindows(points),
    estimate: milestone && hasEnoughHistory(points) ? getTimeToMilestone(points, milestone.targetCount, points.at(-1)?.viewCount) : null,
    probability: milestone?.deadlineTimestamp && hasEnoughHistory(points) ? getMilestoneProbability(points, milestone.targetCount, milestone.deadlineTimestamp) : null,
  }), [points, milestone])
  const state = video.pollState || 'idle'
  const sessionGain = latest && first ? latest.viewCount - first.viewCount : 0
  const progress = milestone && latest && first && milestone.targetCount !== first.viewCount
    ? Math.max(0, Math.min(1, (latest.viewCount - first.viewCount) / (milestone.targetCount - first.viewCount)))
    : 0
  const velocityTone = !milestone || !probability ? 'neutral' : (windows.v30m ?? windows.sessionAvg ?? 0) >= probability.requiredVelocity ? 'above' : 'below'

  // the dashboard sorts on eta, the top bar sums velocity and counts risk; a hit or unreachable
  // target reports no eta so it sinks below the live ones
  useEffect(() => {
    onVitals?.(video.videoId, {
      eta: milestone && !milestone.hitAt ? estimate?.estimatedAt ?? null : null,
      velocity: windows.v30m ?? null,
      risk: Boolean(probability && !milestone?.hitAt && milestone.deadlineTimestamp > Date.now() && probability.probability < 0.4),
    })
  }, [onVitals, video.videoId, milestone, estimate, windows.v30m, probability])

  const pause = async () => db.videos.update(video.id, { pollState: state === 'paused' ? 'idle' : 'paused' })
  const name = video.customLabel || video.title || video.videoId

  return <article className={`track-row${expanded ? ' is-expanded' : ''}${compact ? ' is-compact' : ''}`} tabIndex="0" data-tile-index={index} onKeyDown={event => {
    if (event.target !== event.currentTarget) return
    if (event.key === 'Enter') onOpen(video)
    if (event.key === ' ') { event.preventDefault(); setExpanded(value => !value) }
  }}>
    <div className="track-main" onClick={event => { if (!event.target.closest('button')) onOpen(video) }}>
      <div className="status-col"><b className="track-rank" aria-hidden="true">{index + 1}</b></div>
      <button className="identity-col" onClick={() => setExpanded(value => !value)} aria-expanded={expanded} aria-controls={detailsId}>
        <span className="track-title">{name}</span>
        <span className="track-channel">{video.channelName || 'Awaiting metadata'} <PollBadge state={state} interval={video.pollInterval || 60} className="ml-2" /></span>
      </button>
      <div className="spark-col"><RowSparkline points={points} height={compact ? 30 : 40} /></div>
      <button className="count-col" onClick={() => onOpen(video)} aria-label={`Open ${name} details`}>
        <span className="hero-count">{latest ? <NumberTicker value={latest.viewCount} locale startOnView={false} /> : '—'}</span>
        <span className="count-updated">{latest ? age(latest.timestamp) : video.errorMessage || 'Fetching first sample'}</span>
      </button>
      <div className="stats-col">
        <span className="stat-line"><i>5m</i><b>{metric(windows.v5m)}</b></span>
        <span className={`stat-line ${velocityTone}`}><i>30m</i><b>{metric(windows.v30m)}</b></span>
        <span className="stat-line quiet"><i>{milestone ? 'ETA' : 'SES'}</i><b>{milestone ? (milestone.hitAt ? 'HIT' : estimate?.estimatedAt ? `~${new Date(estimate.estimatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '—') : `${sessionGain >= 0 ? '+' : ''}${sessionGain.toLocaleString()}`}</b></span>
      </div>
      <div className="actions-col">
        <DropdownMenu>
          <DropdownMenuTrigger>
            <button ref={menuButtonRef} type="button" className="menu-trigger" aria-label={`${name} actions`}><span /><span /><span /></button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem className={ITEM} onSelect={() => onOpen(video)}><Eye aria-hidden="true" />View detail</DropdownMenuItem>
            <DropdownMenuItem className={ITEM} onSelect={() => setAsk('label')}><Tag aria-hidden="true" />Set label</DropdownMenuItem>
            <DropdownMenuItem className={ITEM} onSelect={() => onOpen(video, { focus: 'milestone' })}><Target aria-hidden="true" />Add milestone</DropdownMenuItem>
            <DropdownMenuItem className={ITEM} onSelect={pause}>{state === 'paused' ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}{state === 'paused' ? 'Resume' : 'Pause'}</DropdownMenuItem>
            <DropdownMenuItem className={ITEM} onSelect={() => onCompare(video)}><GitCompareArrows aria-hidden="true" />Compare</DropdownMenuItem>
            <DropdownMenuItem className={ITEM} onSelect={() => db.videos.update(video.id, { status: 'archived' })}><Archive aria-hidden="true" />Archive</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem className={`${ITEM} [&_svg]:text-current`} tone="destructive" onSelect={() => setAsk('remove')}><Trash2 aria-hidden="true" />Remove</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
    {milestone && latest && <div className="milestone-progress"><i style={{ width: `${progress * 100}%` }} /><div><span className="milestone-projection">{probability ? <>Proj <b className={probability.projectedAtDeadline >= milestone.targetCount ? '' : 'short'}>{probability.projectedAtDeadline.toLocaleString()}</b> <i>→ {milestone.targetCount.toLocaleString()}</i></> : <i>Target {milestone.targetCount.toLocaleString()}</i>}</span><span>{probability ? `${Math.round(probability.probability * 100)}%` : milestone.deadlineTimestamp ? 'Needs 15 min of data' : 'No deadline'}</span><span>ETA {milestone.hitAt ? 'hit' : estimate?.estimatedAt ? `~${new Date(estimate.estimatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : '—'}</span></div></div>}
    {/* one dialog per row, kept mounted so it can fold away; `ask` picks its copy */}
    <Ask open={ask !== null} {...(ask === 'label'
      ? { title: 'Track label', confirmLabel: 'Save', input: video.customLabel || video.title || '',
          onDone: value => { setAsk(null); if (value !== null) db.videos.update(video.id, { customLabel: value }) } }
      : { title: 'Remove this track?', danger: true, confirmLabel: 'Remove',
          body: 'Its entire local history is deleted with it. This cannot be undone.',
          onDone: value => { setAsk(null); if (value) removeVideo(video) } })} />
    {/* content inside a beUI part is styled with utilities: the isolation layer resets app CSS there */}
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      {/* mt-px: beUI keeps a 1px closed box for smooth projection; this keeps that pixel empty */}
      <CollapsibleContent contentClassName="mt-px border-t border-border bg-(--surface-2) px-5 py-3 max-[700px]:px-3">
        <div id={detailsId} className="flex flex-wrap justify-end gap-x-4 gap-y-1 font-mono text-[12px] text-(--ink-2) tabular-nums max-[700px]:justify-start">
          <span>5m {metric(windows.v5m)}</span><span>30m {metric(windows.v30m)}</span><span>1h {metric(windows.v1h)}</span>
          <span>{latest ? age(latest.timestamp) : 'No data'}</span>
          <span>Next {video.nextPollAt ? Math.max(0, Math.ceil((video.nextPollAt - Date.now()) / 1000)) : '—'}s</span>
        </div>
      </CollapsibleContent>
    </Collapsible>
  </article>
}
