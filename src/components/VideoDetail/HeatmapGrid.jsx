import { useMemo, useRef, useState } from 'react'
import './HeatmapGrid.css'

const DAY_MS = 24 * 60 * 60 * 1000
const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const LEVELS = [0.12, 0.3, 0.5, 0.72, 1]

const dateKey = timestamp => {
  const date = new Date(timestamp)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}

const dateFromKey = key => {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day, 12)
}
const hourLabel = hour => String(hour).padStart(2, '0') + ':00'
const localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local time'

export default function HeatmapGrid({ datapoints = [] }) {
  const [activeCell, setActiveCell] = useState({ row: 0, col: 0 })
  const [pinnedCell, setPinnedCell] = useState(null)
  const gridRef = useRef(null)
  const heatmap = useMemo(() => {
    const valid = datapoints
      .filter(point => Number.isFinite(Number(point.timestamp)))
      .slice()
      .sort((left, right) => left.timestamp - right.timestamp)
    const spansDay = valid.length > 1 && valid.at(-1).timestamp - valid[0].timestamp >= DAY_MS
    const dates = [...new Set(valid.map(point => dateKey(point.timestamp)))]
    const buckets = new Map()

    valid.forEach(point => {
      const velocity = Number(point.velocityPerMin)
      if (!Number.isFinite(velocity)) return
      const hour = new Date(point.timestamp).getHours()
      const key = dateKey(point.timestamp) + '-' + hour
      const bucket = buckets.get(key) ?? { sum: 0, count: 0 }
      bucket.sum += velocity
      bucket.count += 1
      buckets.set(key, bucket)
    })

    const cells = new Map()
    let peak = 0
    buckets.forEach((bucket, key) => {
      const average = bucket.sum / bucket.count
      cells.set(key, { average, count: bucket.count })
      peak = Math.max(peak, average)
    })
    return { spansDay, dates, cells, peak }
  }, [datapoints])

  if (!heatmap.spansDay) return <section className="heatmap-section">
    <header><span className="eyebrow">HOURLY VELOCITY PATTERN</span></header>
    <div className="heatmap-placeholder">Need 24h of data for heatmap</div>
  </section>

  const row = Math.min(activeCell.row, heatmap.dates.length - 1)
  const column = Math.min(activeCell.col, HOURS.length - 1)
  const moveFocus = (event, rowIndex, hourIndex) => {
    const delta = {
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    }[event.key]
    if (!delta) return
    event.preventDefault()
    const nextRow = Math.max(0, Math.min(heatmap.dates.length - 1, rowIndex + delta[0]))
    const nextHour = Math.max(0, Math.min(HOURS.length - 1, hourIndex + delta[1]))
    setActiveCell({ row: nextRow, col: nextHour })
    setPinnedCell(null)
    gridRef.current?.querySelector('[data-cell="' + nextRow + '-' + nextHour + '"]')?.focus()
  }

  return <section className="heatmap-section" aria-label="Hourly velocity pattern">
    <header>
      <span className="eyebrow">HOURLY VELOCITY PATTERN</span>
      <div className="heatmap-heading-meta"><span className="heatmap-peak">PEAK {heatmap.peak.toFixed(1)} V/MIN</span><span className="heatmap-zone">LOCAL · {localTimeZone}</span></div>
    </header>
    <div className="heatmap-scroll">
      <div ref={gridRef} className="heatmap-grid" role="grid" aria-label="Average hourly velocity by tracked date"
        aria-rowcount={heatmap.dates.length + 1} aria-colcount={HOURS.length + 1}>
        <div className="heatmap-row" role="row">
          <span className="heatmap-corner" role="columnheader" aria-label="Date" />
          {HOURS.map(hour => <span className="heatmap-hour" role="columnheader" aria-label={hourLabel(hour)} key={'hour-' + hour}>
            {hour % 3 === 0 ? hour : ''}
          </span>)}
        </div>
        {heatmap.dates.map((date, rowIndex) => {
          const dateObject = dateFromKey(date)
          const rowLabel = dateObject.toLocaleDateString([], { month: 'short', day: 'numeric' })
          const weekday = dateObject.toLocaleDateString([], { weekday: 'short' })
          return <div className="heatmap-row" role="row" key={date}>
            <span className="heatmap-date" role="rowheader">{rowLabel}</span>
            {HOURS.map((hour, hourIndex) => {
              const key = date + '-' + hour
              const cell = heatmap.cells.get(key)
              const intensity = cell && heatmap.peak > 0 ? Math.max(0, Math.min(1, cell.average / heatmap.peak)) : 0
              const label = weekday + ', ' + rowLabel + ' at ' + hourLabel(hour) + (cell
                ? ' - average ' + cell.average.toFixed(1) + ' views per minute (' + cell.count + ' sample' + (cell.count === 1 ? '' : 's') + ')'
                : ' - no samples')
              const isActive = rowIndex === row && hourIndex === column
              const isPinned = pinnedCell === rowIndex + '-' + hourIndex
              const edge = hourIndex < 4 ? ' edge-start' : hourIndex >= 20 ? ' edge-end' : ''
              return <span className={'heatmap-cell' + edge + (!cell ? ' is-empty' : cell.average === 0 ? ' is-zero' : '') + (isPinned ? ' is-pinned' : '')}
                style={{ '--heat-opacity': intensity }} tabIndex={isActive ? 0 : -1} role="gridcell"
                aria-label={label} key={key} data-cell={rowIndex + '-' + hourIndex}
                onFocus={() => setActiveCell({ row: rowIndex, col: hourIndex })}
                onKeyDown={event => moveFocus(event, rowIndex, hourIndex)}
                onClick={event => {
                  event.currentTarget.focus()
                  setPinnedCell(current => current === rowIndex + '-' + hourIndex ? null : rowIndex + '-' + hourIndex)
                }}>
                <span className="heatmap-tooltip" role="tooltip">{label}</span>
              </span>
            })}
          </div>
        })}
      </div>
    </div>
    <div className="heatmap-legend" role="group" aria-label="Average hourly velocity intensity">
      <span>LOW</span>
      <span className="heatmap-legend-scale" aria-hidden="true">
        {LEVELS.map(level => <i key={level} style={{ opacity: level }} />)}
      </span>
      <span>{heatmap.peak.toFixed(1)}+ V/MIN</span>
      <span className="heatmap-no-sample"><i aria-hidden="true" /> no samples</span>
      <span className="heatmap-key-help">Arrow keys inspect cells</span>
    </div>
  </section>
}
