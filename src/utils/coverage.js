import { detectBatchFlush } from './velocity.js'

const HOUR = 3600000
// local clock hours, so segments line up with the times people read (half-hour zones included)
const hourStart = timestamp => { const date = new Date(timestamp); date.setMinutes(0, 0, 0); return date.getTime() }

// How well each hour is backed by samples, so a velocity figure can be read against the evidence
// under it. Nothing is stored: this is derived from the datapoints on every call.
//   schedule  at least 80% of the samples the poll interval should have produced
//   sparse    some samples, but fewer than that
//   gap       no samples at all where at least one was due
//   batch     the hour holds a batch flush (a delayed count landing at once), which inflates velocity
// Expected counts use the track's current interval and only the part of an hour the track was
// actually being watched, so the first and the running hour are not marked down for being partial.
export function hourlyCoverage(datapoints, { intervalSeconds = 60, now = Date.now(), hours = 24 } = {}) {
  const points = [...(datapoints || [])]
    .filter(point => Number.isFinite(Number(point.timestamp)) && Number.isFinite(Number(point.viewCount)))
    .sort((a, b) => a.timestamp - b.timestamp)
  if (!points.length) return []
  const first = points[0].timestamp
  const lastHour = hourStart(now)
  const firstHour = Math.max(hourStart(first), lastHour - (hours - 1) * HOUR)
  const batchTimes = new Set(detectBatchFlush(points).map(index => points[index].timestamp))
  const step = Math.max(1, intervalSeconds) * 1000

  const rows = []
  for (let start = firstHour; start <= lastHour; start += HOUR) {
    const end = start + HOUR
    const watchedFrom = Math.max(start, first), watchedTo = Math.min(end, now)
    const expected = Math.max(0, (watchedTo - watchedFrom) / step)
    let count = 0, batches = 0
    for (const point of points) {
      if (point.timestamp < start) continue
      if (point.timestamp >= end) break
      count += 1
      if (batchTimes.has(point.timestamp)) batches += 1
    }
    const status = batches > 0 ? 'batch'
      : expected < 1 || count >= expected * 0.8 ? 'schedule'
      : count === 0 ? 'gap'
      : 'sparse'
    rows.push({ start, count, expected, batches, status })
  }
  return rows
}
