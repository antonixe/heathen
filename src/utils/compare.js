import { viewsBetween } from './velocity.js'

// Steps the shared axis can use, in minutes. The smallest one that keeps the longest history
// within `maxPoints` categories wins, so a two-hour track reads in 5-minute steps and a
// two-week one in 12-hour steps.
const STEPS = [1, 5, 10, 15, 30, 60, 120, 180, 360, 720, 1440]

export function elapsedLabel(minutes) {
  if (minutes === 0) return '+0'
  const days = Math.floor(minutes / 1440), hours = Math.floor((minutes % 1440) / 60), mins = minutes % 60
  if (days) return `+${days}d${hours ? ` ${hours}h` : ''}`
  if (hours) return `+${hours}h${mins ? ` ${mins}m` : ''}`
  return `+${mins}m`
}

/**
 * Line releases up by time since each was first observed.
 * `histories` holds each release's samples, oldest first. Each series gets the views gained since
 * its own first sample at every step, interpolated between samples; steps past the end of a
 * shorter history are null, so its line stops instead of flattening out.
 */
export function alignGains(histories, { maxPoints = 49 } = {}) {
  const usable = histories.map(points => points.length >= 2 ? points : [])
  const spans = usable.map(points => points.length ? (points.at(-1).timestamp - points[0].timestamp) / 60000 : 0)
  const longest = Math.max(0, ...spans)
  const stepMinutes = STEPS.find(step => longest / step <= maxPoints - 1) ?? Math.ceil(longest / (maxPoints - 1) / 1440) * 1440
  const count = Math.floor(longest / stepMinutes) + 1
  const categories = Array.from({ length: count }, (_, i) => elapsedLabel(i * stepMinutes))
  const values = usable.map((points, index) => Array.from({ length: count }, (_, i) => {
    if (!points.length || i * stepMinutes > spans[index]) return null
    const start = points[0].timestamp
    return i === 0 ? 0 : viewsBetween(points, start, start + i * stepMinutes * 60000)
  }))
  return { categories, values, stepMinutes }
}
