import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { LineChart, LineChartLegend, LineChartPlot, LineChartTooltip } from '@/components/charts/line-chart'
import { CenterMorphModal, CenterMorphModalContent } from '@/components/motion/center-morph-modal'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/motion/select'
import { db } from '../../db/db.js'
import { alignGains } from '../../utils/compare.js'
import { compact } from '../../utils/format.js'

const whole = value => Math.round(value).toLocaleString()

const COLORS = ['var(--amber)', 'var(--green)']
const TRIGGER = 'h-[34px] pointer-coarse:h-11 w-full rounded-sm border border-border bg-(--well) px-2 font-sans text-[12px] tracking-normal text-foreground'

// The modal stays mounted so it can fold away; the body mounts on each open, so the picks start
// from the release the comparison was opened on.
export default function CompareView({ open, onClose, ...props }) {
  return <CenterMorphModal open={open} onOpenChange={next => { if (!next) onClose() }} labels={{ close: 'Close comparison' }}>
    <CenterMorphModalContent ariaLabel="Compare tracked releases" className="max-w-[860px]">
      <CompareBody {...props} />
    </CenterMorphModalContent>
  </CenterMorphModal>
}

function CompareBody({ videos, initial }) {
  const firstId = initial?.videoId || videos[0]?.videoId || ''
  const [a, setA] = useState(firstId)
  const [b, setB] = useState(() => videos.find(video => video.videoId !== firstId)?.videoId || '')
  const rowsA = useLiveQuery(() => a ? db.datapoints.where('videoId').equals(a).sortBy('timestamp') : [], [a])
  const rowsB = useLiveQuery(() => b ? db.datapoints.where('videoId').equals(b).sortBy('timestamp') : [], [b])
  const loading = rowsA === undefined || rowsB === undefined
  const titleFor = id => {
    const video = videos.find(item => item.videoId === id)
    return video?.customLabel || video?.title || 'Release'
  }
  const aligned = useMemo(() => loading ? null : alignGains([rowsA, rowsB]), [loading, rowsA, rowsB])
  const enough = aligned?.values.every(values => values.filter(value => value !== null).length >= 2)
  const series = useMemo(() => aligned ? [a, b].map((id, index) => ({
    id: `release-${index}`, name: titleFor(id), color: COLORS[index], values: aligned.values[index],
  })) : [], [aligned, a, b, videos]) // eslint-disable-line react-hooks/exhaustive-deps
  const lead = useMemo(() => enough ? leadAtSharedHorizon(aligned) : null, [aligned, enough])

  // Picking the release already on the other side swaps the two, so A and B never match.
  const pickA = next => { if (next === b) setB(a); setA(next) }
  const pickB = next => { if (next === a) setA(b); setB(next) }

  return <div className="compare sheet app-scope">
    <header><div><span className="eyebrow">RELATIVE MOMENTUM</span><h2>Compare tracked releases</h2></div></header>
    {videos.length < 2 ? <div className="compare-empty"><p>Track at least two releases to compare their momentum.</p></div> : <>
      <div className="compare-controls">
        <ReleasePick id="compare-a" label="RELEASE A" color={COLORS[0]} value={a} onChange={pickA} videos={videos} titleFor={titleFor} />
        <span aria-hidden="true">VS</span>
        <ReleasePick id="compare-b" label="RELEASE B" color={COLORS[1]} value={b} onChange={pickB} videos={videos} titleFor={titleFor} />
      </div>
      {!loading && !enough ? <div className="compare-empty"><p>At least two samples per release are needed to compare view gains.</p></div> : <>
        {lead && <p className="compare-lead">
          At <b>{aligned.categories[lead.index]}</b> after first observation, {lead.leader === null ? 'both releases had gained the same views.' : <>
            <b className={lead.leader === 0 ? 'amber' : 'green'}>{titleFor(lead.leader === 0 ? a : b)}</b> was ahead by {whole(lead.gap)} views{lead.ratio ? ` (${lead.ratio}×)` : ''}.
          </>}
        </p>}
        <div className="compare-chart">
          <LineChart
            series={series}
            categories={aligned?.categories ?? ['+0', '+1']}
            status={loading ? 'loading' : 'ready'}
            variant="line"
            curve="monotone"
            label="Views gained since each release's first observation"
            formatValue={value => `${whole(value)} views`}
            formatTick={compact}
            labels={{ category: 'Elapsed' }}
            className="space-y-2 font-mono text-[11px]"
          >
            <LineChartLegend className="text-[11px]" />
            <LineChartPlot height={300} fadeEdges={false} />
            <LineChartTooltip />
          </LineChart>
        </div>
      </>}
      <footer>Views gained · each release is aligned to its first observation, so the horizontal axis is time since tracking began.</footer>
    </>}
  </div>
}

function ReleasePick({ id, label, color, value, onChange, videos, titleFor }) {
  return <div className="compare-pick">
    <span id={id} className="compare-pick-label"><i className="swatch line" style={{ background: color }} />{label}</span>
    <Select value={value} onValueChange={onChange} className="w-full min-w-0">
      <SelectTrigger aria-labelledby={id} className={TRIGGER}><SelectValue /></SelectTrigger>
      <SelectContent className="text-[12px] tracking-normal">
        {videos.map(video => <SelectItem key={video.videoId} value={video.videoId} className="font-sans">{titleFor(video.videoId)}</SelectItem>)}
      </SelectContent>
    </Select>
  </div>
}

// The furthest step both releases reached, and who had gained more by then.
function leadAtSharedHorizon({ values }) {
  const [first, second] = values
  let index = -1
  for (let i = 0; i < first.length; i += 1) if (first[i] !== null && second[i] !== null) index = i
  if (index < 1) return null
  const gains = [first[index], second[index]]
  const gap = Math.round(Math.abs(gains[0] - gains[1]))
  if (gap === 0) return { index, leader: null }
  const leader = gains[0] > gains[1] ? 0 : 1, trailing = gains[1 - leader]
  const ratio = trailing > 0 ? (gains[leader] / trailing).toFixed(1) : null
  return { index, leader, gap, ratio }
}
