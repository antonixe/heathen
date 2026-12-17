import { useMemo } from 'react'
import { StatusBar, StatusBarLegend, StatusBarPlot, StatusBarTooltip } from '@/components/charts/status-bar'
import { hourlyCoverage } from '../../utils/coverage.js'

// One segment per hour: whether the velocity figures above rest on clean, regular samples.
// Built from the stored datapoints on every render; nothing new is saved.
const STATUSES = [
  { id: 'schedule', label: 'On schedule', color: 'var(--green)' },
  { id: 'sparse', label: 'Sparse', color: 'var(--amber)' },
  { id: 'gap', label: 'Gap', color: 'var(--coral)' },
  { id: 'batch', label: 'Batch flush', color: 'var(--batch)' },
]

const hourLabel = start => {
  const date = new Date(start), today = new Date()
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return date.toDateString() === today.toDateString() ? time : `${date.toLocaleDateString([], { weekday: 'short' })} ${time}`
}
const plural = (count, word) => `${count.toLocaleString()} ${word}${count === 1 ? '' : 's'}`

export default function CoverageStrip({ points, intervalSeconds }) {
  const rows = useMemo(() => hourlyCoverage(points, { intervalSeconds, hours: 24 }), [points, intervalSeconds])
  const data = useMemo(() => rows.map(row => ({
    id: String(row.start),
    label: hourLabel(row.start),
    status: row.status,
    description: [`${plural(row.count, 'sample')} of ~${Math.max(1, Math.round(row.expected))} expected`,
      row.batches ? `${row.batches === 1 ? '1 batch flush' : `${row.batches} batch flushes`} inflating velocity` : null].filter(Boolean).join(' · '),
  })), [rows])

  return <section className="coverage-section">
    <header>
      <span className="eyebrow">SAMPLING COVERAGE</span>
      <span className="coverage-meta">Last {rows.length}h · every {intervalSeconds >= 60 ? `${intervalSeconds / 60}m` : `${intervalSeconds}s`}</span>
    </header>
    {data.length
      ? <StatusBar data={data} statuses={STATUSES} label="Sampling coverage by hour" className="space-y-2 text-[11px] text-(--text-3)">
          <StatusBarPlot barClassName="h-6 rounded-[1px]" className="font-mono" />
          <StatusBarTooltip className="rounded-[3px] border border-(--border-strong) bg-(--panel-raised) text-[11.5px] shadow-none" />
          <StatusBarLegend showCounts className="font-mono text-[10.5px]" />
        </StatusBar>
      : <p className="help">Coverage appears once the first sample is in.</p>}
  </section>
}
