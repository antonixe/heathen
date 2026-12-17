import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useRef, useState } from 'react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { db } from '../../db/db.js'
import { chart } from '../../utils/theme.js'
import { useModalBehavior } from '../../hooks/useModalBehavior.js'

export default function CompareView({ videos, initial, onClose }) {
  const dialogRef = useRef(null)
  const firstId = initial?.videoId || videos[0]?.videoId || ''
  const secondId = videos.find(video => video.videoId !== firstId)?.videoId || ''
  const [a, setA] = useState(firstId), [b, setB] = useState(secondId)
  useModalBehavior(dialogRef, onClose)
  const rowsA = useLiveQuery(() => a ? db.datapoints.where('videoId').equals(a).sortBy('timestamp') : [], [a], [])
  const rowsB = useLiveQuery(() => b ? db.datapoints.where('videoId').equals(b).sortBy('timestamp') : [], [b], [])
  const data = useMemo(() => {
    const map = new Map()
    const startA = rowsA[0]?.timestamp || 0, startB = rowsB[0]?.timestamp || 0
    rowsA.forEach(point => {
      const minute = Math.round((point.timestamp - startA) / 300000) * 5
      map.set(minute, { minute, a: point.viewCount - (rowsA[0]?.viewCount || 0) })
    })
    rowsB.forEach(point => {
      const minute = Math.round((point.timestamp - startB) / 300000) * 5
      map.set(minute, { ...(map.get(minute) || { minute }), b: point.viewCount - (rowsB[0]?.viewCount || 0) })
    })
    return [...map.values()].sort((left, right) => left.minute - right.minute)
  }, [rowsA, rowsB])
  const c = chart()
  const axisTick = { fill: c.label, fontSize: 10, fontFamily: 'IBM Plex Mono' }
  const titleFor = id => {
    const video = videos.find(item => item.videoId === id)
    return video?.customLabel || video?.title || 'Release'
  }

  return <div className="overlay" role="presentation" onMouseDown={event => event.target === event.currentTarget && onClose()}>
    <section ref={dialogRef} className="modal compare" role="dialog" aria-modal="true" aria-labelledby="compare-title" tabIndex="-1">
      <header><div><span className="eyebrow">RELATIVE MOMENTUM</span><h2 id="compare-title">Compare tracked releases</h2></div>
        <button className="plain close" onClick={onClose} aria-label="Close comparison">ESC</button></header>
      {videos.length < 2 ? <div className="compare-empty"><p>Track at least two releases to compare their momentum.</p></div> : <>
        <div className="compare-controls">
          <label>RELEASE A<select aria-label="First release" value={a} onChange={event => {
            const next = event.target.value
            setA(next)
            if (next === b) setB(videos.find(video => video.videoId !== next)?.videoId || '')
          }}>{videos.map(video => <option key={video.videoId} value={video.videoId} disabled={video.videoId === b}>{titleFor(video.videoId)}</option>)}</select></label>
          <span aria-hidden="true">VS</span>
          <label>RELEASE B<select aria-label="Second release" value={b} onChange={event => setB(event.target.value)}>{videos.map(video => <option key={video.videoId} value={video.videoId} disabled={video.videoId === a}>{titleFor(video.videoId)}</option>)}</select></label>
        </div>
        {rowsA.length < 2 || rowsB.length < 2 || data.length < 2 ? <div className="compare-empty"><p>At least two distinct samples per release are needed to compare view gains.</p></div> : <>
          <div className="compare-legend"><span><i className="swatch line amber" />{titleFor(a)}</span><span><i className="swatch line green" />{titleFor(b)}</span></div>
          <div className="compare-chart"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} accessibilityLayer desc="View gains aligned to each release's first observation. Use arrow keys to inspect points.">
            <CartesianGrid vertical={false} stroke={c.grid} />
            <XAxis dataKey="minute" axisLine={false} tickLine={false} tick={axisTick} />
            <YAxis axisLine={false} tickLine={false} tick={axisTick} />
            <Tooltip contentStyle={{ background: c.panel, border: `1px solid ${c.border}`, borderRadius: 2, fontFamily: 'IBM Plex Mono', fontSize: 11.5, boxShadow: 'none' }} labelStyle={{ color: c.text }} />
            <Line name={titleFor(a)} dataKey="a" stroke={c.amber} strokeWidth={2} dot={false} isAnimationActive={false} />
            <Line name={titleFor(b)} dataKey="b" stroke={c.green} strokeWidth={2} dot={false} isAnimationActive={false} />
          </LineChart></ResponsiveContainer></div>
        </>}
        <footer>Views gained · each release is aligned to its first observation; horizontal axis is elapsed minutes.</footer>
      </>}
    </section>
  </div>
}
