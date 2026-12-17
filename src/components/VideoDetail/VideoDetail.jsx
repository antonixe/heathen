import { useMemo, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, POLL_INTERVALS } from '../../db/db.js'
import { downloadFile, videoToCsv } from '../../utils/export.js'
import { getAllVelocityWindows, getRollingVelocity, viewsBetween } from '../../utils/velocity.js'
import { age, metric } from '../../utils/format.js'

const DAY = 24 * 3600000, HOUR = 3600000
const SPARK_SAMPLES = 60
const clock = timestamp => new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

// a readable trend under each headline number; arrows or hover read single samples
function StatSpark({ data, labels, label, color, format }) {
  if (data.filter(value => value !== null && value !== undefined).length < 2) return <div className="stat-spark" aria-hidden="true" />
  return <div className="stat-spark">
    <Sparkline data={data} labels={labels} label={label} color={color} height={28} strokeWidth={1.25}
      variant="area" interactive readout="inspect" formatValue={format} className="w-full" />
  </div>
}
// null when there is no usable baseline, so a first-ever reading never renders as "+100%"
const change = (current, previous) =>
  current === null || current === undefined || !previous ? null : (current - previous) / Math.abs(previous)

function Delta({ ratio, baseline }) {
  if (ratio === null) return <span className="delta flat">No baseline yet</span>
  const direction = Math.abs(ratio) < 0.005 ? 'flat' : ratio > 0 ? 'up' : 'down'
  const arrow = direction === 'up' ? '↑' : direction === 'down' ? '↓' : '–'
  return <>
    <span className={`delta ${direction}`}>{arrow} {direction === 'flat' ? 'No change' : `${(Math.abs(ratio) * 100).toFixed(1)}%`}</span>
    {baseline && <em>vs {baseline}</em>}
  </>
}
import { Archive } from 'lucide-react'
import { NumberTicker } from '@/components/motion/number-ticker'
import { Sparkline } from '@/components/charts/sparkline'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/motion/dropdown-menu'
import PollBadge from '../shared/PollBadge.jsx'
import VelocityChart from './VelocityChart.jsx'
import HeatmapGrid from './HeatmapGrid.jsx'
import CoverageStrip from './CoverageStrip.jsx'
import MilestonePanel from './MilestonePanel.jsx'
import NotesLog from './NotesLog.jsx'
import SessionLog from './SessionLog.jsx'
import SidebarSection from './SidebarSection.jsx'
import { Input } from '@/components/motion/input'
import { useModalBehavior } from '../../hooks/useModalBehavior.js'

export default function VideoDetail({ video, initialFocus, onClose }) {
  const dialogRef = useRef(null)
  const points = useLiveQuery(() => db.datapoints.where('videoId').equals(video.videoId).sortBy('timestamp'), [video.videoId], [])
  const notes = useLiveQuery(() => db.notes.where('videoId').equals(video.videoId).sortBy('timestamp'), [video.videoId], [])
  const milestones = useLiveQuery(() => db.milestones.where('videoId').equals(video.videoId).sortBy('createdAt'), [video.videoId], [])
  const paused = video.pollState === 'paused'
  useModalBehavior(dialogRef, onClose)

  const windows = useMemo(() => getAllVelocityWindows(points), [points])
  const latest = points.at(-1), first = points[0]
  const sessionGain = latest && first ? latest.viewCount - first.viewCount : 0

  // every headline number gets the same period one step back to measure against
  const trend = useMemo(() => {
    const last = points.at(-1)
    if (!last) return {}
    const now = last.timestamp
    const priorWindow = points.filter(point => point.timestamp <= now - 30 * 60000)
    return {
      velocity: windows.v30m,
      velocityPrev: getRollingVelocity(priorWindow, 30),
      day: viewsBetween(points, now - DAY, now),
      dayPrev: viewsBetween(points, now - 2 * DAY, now - DAY),
      hours: first ? (now - first.timestamp) / 3600000 : 0,
    }
  }, [points, windows.v30m, first])

  const sparks = useMemo(() => {
    const recent = points.slice(-SPARK_SAMPLES), last = points.at(-1)
    // views gained in each of the last 24 hours, oldest first; null where there is no history yet
    const hourly = last ? Array.from({ length: 24 }, (_, index) => {
      const end = last.timestamp - (23 - index) * HOUR
      return { end, gained: end - HOUR < points[0].timestamp ? null : viewsBetween(points, end - HOUR, end) }
    }) : []
    return {
      times: recent.map(point => clock(point.timestamp)),
      views: recent.map(point => point.viewCount),
      velocity: recent.map(point => point.velocityPerMin ?? null),
      hourLabels: hourly.map(row => `${clock(row.end - HOUR)}–${clock(row.end)}`),
      hourly: hourly.map(row => row.gained),
    }
  }, [points])

  return <div ref={dialogRef} className="detail-page" role="dialog" aria-modal="true" aria-label={`${video.customLabel || video.title} detail`} tabIndex="-1">
    <header className="detail-top">
      <div className="detail-heading">
        <button className="detail-back" onClick={onClose} aria-label="Back to dashboard">←</button>
        <div className="detail-title">
          <h1>{video.customLabel || video.title}</h1>
          <p><PollBadge state={video.pollState || 'idle'} interval={video.pollInterval || 60} />{video.channelName || 'Awaiting metadata'} <i>·</i> <code>{video.videoId}</code></p>
        </div>
      </div>
      <div className="detail-actions">
        <button onClick={() => db.videos.update(video.id, { pollState: paused ? 'idle' : 'paused' })}>{paused ? 'Resume' : 'Pause'}</button>
        <button onClick={() => downloadFile(`${video.videoId}.csv`, videoToCsv(points, notes), 'text/csv')}>Export CSV</button>
        <div className="detail-more">
          <DropdownMenu>
            <DropdownMenuTrigger><button type="button" className="menu-trigger" aria-label="More actions"><span /><span /><span /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              <DropdownMenuItem className="h-8 gap-2 text-[12.5px] [&_svg]:size-3.5 [&_svg]:text-(--text-4)" onSelect={() => db.videos.update(video.id, { status: 'archived' })}><Archive aria-hidden="true" />Archive track</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>

    {/* the page never showed where the track actually stands; the chart alone made you infer it */}
    <section className="detail-summary">
      <article className="stat-card">
        <header><i className="stat-icon views">▦</i>Views</header>
        <b className="stat-value">{latest ? <NumberTicker value={latest.viewCount} locale startOnView={false} /> : '—'}</b>
        <StatSpark data={sparks.views} labels={sparks.times} label={`Views, last ${sparks.views.length} samples`} color="var(--amber)"
          format={value => Math.round(value).toLocaleString()} />
        <footer className="stat-foot"><span>{latest ? age(latest.timestamp) : video.errorMessage || 'Awaiting first sample'}</span></footer>
      </article>

      <article className="stat-card">
        <header><i className="stat-icon rate">⇗</i>Velocity · 30m</header>
        <b className="stat-value">{metric(windows.v30m)}<small> v/min</small></b>
        <StatSpark data={sparks.velocity} labels={sparks.times} label={`Velocity per minute, last ${sparks.velocity.length} samples`} color="var(--green)"
          format={value => `${metric(value)} v/min`} />
        <footer className="stat-foot">
          <Delta ratio={change(trend.velocity, trend.velocityPrev)} baseline={trend.velocityPrev ? metric(trend.velocityPrev) : null} />
        </footer>
      </article>

      <article className="stat-card">
        <header><i className="stat-icon day">◷</i>Last 24h</header>
        <b className="stat-value">{trend.day === null || trend.day === undefined ? '—' : `+${Math.round(trend.day).toLocaleString()}`}</b>
        <StatSpark data={sparks.hourly} labels={sparks.hourLabels} label="Views gained per hour, last 24 hours" color="var(--teal)"
          format={value => `+${Math.round(value).toLocaleString()}`} />
        <footer className="stat-foot">
          <Delta ratio={change(trend.day, trend.dayPrev)} baseline={trend.dayPrev ? Math.round(trend.dayPrev).toLocaleString() : null} />
        </footer>
      </article>

      <article className="stat-card">
        <header><i className="stat-icon session">∑</i>Session</header>
        <b className="stat-value">{sessionGain >= 0 ? '+' : ''}{sessionGain.toLocaleString()}</b>
        {/* the session line would only repeat the views line; the slot keeps the four footers level */}
        <div className="stat-spark" aria-hidden="true" />
        <footer className="stat-foot">
          <span>{points.length.toLocaleString()} samples</span>
          <em>{trend.hours >= 1 ? `over ${Math.round(trend.hours)}h` : 'under an hour'}</em>
        </footer>
      </article>
    </section>

    <div className="detail-layout">
      <aside className="detail-sidebar">
        <MilestonePanel videoId={video.videoId} points={points} milestones={milestones} focusAdd={initialFocus === 'milestone'} />
        <NotesLog videoId={video.videoId} notes={notes} />
        <SessionLog video={video} points={points} notes={notes} />
        {/* configuration last: you open a track to read it far more often than to re-tag it */}
        <SidebarSection id="track-settings" title="TRACK SETTINGS" defaultOpen={false} className="metadata-section">
          {/* saved on blur or Enter, so a half-typed label never lands mid-edit */}
          <div className="grid gap-4">
            <Input label="Custom label" defaultValue={video.customLabel || ''} onKeyDown={event => event.key === 'Enter' && event.currentTarget.blur()}
              onBlur={event => db.videos.update(video.id, { customLabel: event.target.value.trim() })} />
            <Input label="Tags" defaultValue={(video.tags || []).join(', ')} placeholder="artist, region" onKeyDown={event => event.key === 'Enter' && event.currentTarget.blur()}
              onBlur={event => db.videos.update(video.id, { tags: event.target.value.split(',').map(value => value.trim()).filter(Boolean) })} />
          </div>
          <div className="field">
            <span>POLL INTERVAL</span>
            <div className="segmented spread" role="group" aria-label="Poll interval">
              {POLL_INTERVALS.map(([value, name]) => <button key={value} type="button" aria-pressed={Number(video.pollInterval) === value}
                className={Number(video.pollInterval) === value ? 'active' : ''} onClick={() => db.videos.update(video.id, { pollInterval: value })}>{name}</button>)}
            </div>
          </div>
          <p className="help">Added {new Date(video.addedAt).toLocaleString()}</p>
        </SidebarSection>
      </aside>
      <main className="detail-main">
        <VelocityChart points={points} notes={notes} milestones={milestones} />
        <CoverageStrip points={points} intervalSeconds={video.pollInterval || 60} />
        <HeatmapGrid datapoints={points} />
      </main>
    </div>
  </div>
}
