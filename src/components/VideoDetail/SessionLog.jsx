import { Fragment, useMemo, useState } from 'react'
import { CenterMorphModal, CenterMorphModalContent } from '@/components/motion/center-morph-modal'
import { Table } from '@/components/motion/table'
import { detectBatchFlush } from '../../utils/velocity.js'
import { downloadFile, videoToCsv } from '../../utils/export.js'
import SidebarSection from './SidebarSection.jsx'

// the sidebar table stays a short, plain list; the expanded log holds every observation
const LIMIT = 500
const timeOf = ts => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
const dayOf = ts => new Date(ts).toLocaleDateString([], { weekday: 'short', day: '2-digit', month: 'short' })
const signed = value => value === null || value === undefined ? '—' : `${value >= 0 ? '+' : ''}${value.toLocaleString()}`
const HEAD = 'font-mono text-[9.5px] uppercase tracking-[0.16em] text-(--text-4)'
const CELL = 'font-mono text-[12px] tabular-nums'

const COLUMNS = [
  { key: 'timestamp', header: <span className={HEAD}>Time</span>, sortable: true, width: '190px',
    cell: row => <span className={`${CELL} text-(--text-3)`}><span className="text-(--text-4)">{dayOf(row.timestamp)}</span> {timeOf(row.timestamp)}</span> },
  { key: 'viewCount', header: <span className={HEAD}>Views</span>, sortable: true, align: 'right',
    cell: row => <span className={`${CELL} text-foreground`}>{row.viewCount.toLocaleString()}</span> },
  { key: 'delta', header: <span className={HEAD}>Δ</span>, sortable: true, align: 'right', sortValue: row => row.delta ?? -Infinity,
    cell: row => <span className={`${CELL} ${row.batch ? 'text-(--batch)' : 'text-(--text-3)'}`}>{signed(row.delta)}</span> },
  { key: 'velocityPerMin', header: <span className={HEAD}>V/min</span>, sortable: true, align: 'right', sortValue: row => row.velocityPerMin ?? -Infinity,
    cell: row => <span className={`${CELL} ${row.batch ? 'text-(--batch)' : 'text-(--text-3)'}`}>{row.velocityPerMin?.toFixed(1) ?? '—'}</span> },
  { key: 'batch', header: <span className={HEAD}>Flag</span>, width: '96px', sortable: true, sortValue: row => (row.batch ? 1 : 0),
    cell: row => row.batch ? <span className="font-mono text-[10.5px] uppercase tracking-[0.06em] text-(--batch)">Batch</span> : null },
]

export default function SessionLog({ video, points, notes }) {
  const [expanded, setExpanded] = useState(false)
  // O(n²) over the whole history, and this re-renders on every poll
  const flagged = useMemo(() => new Set(detectBatchFlush(points)), [points])
  const rows = useMemo(() => points.slice(-LIMIT).reverse(), [points])
  // every observation, newest first; sortable by Δ or v/min to surface spikes
  const allRows = useMemo(() => expanded ? points.map((point, index) => ({ ...point, batch: flagged.has(index) })).reverse() : [], [expanded, points, flagged])
  const exportCsv = () => downloadFile(`${video.videoId}.csv`, videoToCsv(points, notes), 'text/csv')

  return <SidebarSection id="log" title="LOG" className="session-section"
    meta={<><span>{points.length.toLocaleString()} samples</span>
      <button className="plain" onClick={() => setExpanded(true)} aria-label="Expand log" aria-haspopup="dialog">⤢</button></>}>
    <div className="table-scroll">
      <table>
        <thead><tr><th>TIME</th><th>VIEWS</th><th>V/MIN</th></tr></thead>
        <tbody>{rows.map((point, i) => {
          const index = points.length - 1 - i
          const day = dayOf(point.timestamp)
          const newDay = i === 0 || day !== dayOf(rows[i - 1].timestamp)
          return <Fragment key={point.id || point.timestamp}>
            {newDay && <tr className="log-day"><td colSpan={3}>{day}</td></tr>}
            <tr className={flagged.has(index) ? 'is-batch' : ''}
              title={`${signed(point.delta)} views${flagged.has(index) ? ' · batch flush' : ''}`}>
              <td>{timeOf(point.timestamp)}</td>
              <td>{point.viewCount.toLocaleString()}</td>
              <td>{point.velocityPerMin?.toFixed(1) ?? '—'}</td>
            </tr>
          </Fragment>
        })}</tbody>
      </table>
    </div>
    {points.length > LIMIT && <p className="help">Showing the latest {LIMIT} rows here. Expand the log to read every observation.</p>}
    <button className="export-link" onClick={exportCsv}>Export CSV</button>

    <CenterMorphModal open={expanded} onOpenChange={setExpanded} labels={{ close: 'Close log' }}>
      <CenterMorphModalContent ariaLabel={`Log, ${video.customLabel || video.title || video.videoId}`} className="max-w-[780px]">
        <div className="log-sheet app-scope">
          <header>
            <h3>{video.customLabel || video.title || video.videoId}</h3>
            <span>{points.length.toLocaleString()} samples</span>
          </header>
          <Table data={allRows} columns={COLUMNS} getRowId={row => String(row.id ?? row.timestamp)}
            rowHeight={34} height={Math.max(240, Math.min(560, (typeof window === 'undefined' ? 800 : window.innerHeight) - 220))}
            emptyState={<span className="font-mono text-[11px] text-(--text-4)">No samples yet.</span>}
            labels={{ empty: 'No samples yet.' }}
            className="rounded-none border-x-0 bg-(--surface-2) text-[12px]" />
          <footer>
            <span className="help">Sort by Δ or v/min to find spikes. Batch flushes are flagged.</span>
            <button className="export-link" onClick={exportCsv}>Export CSV</button>
          </footer>
        </div>
      </CenterMorphModalContent>
    </CenterMorphModal>
  </SidebarSection>
}
