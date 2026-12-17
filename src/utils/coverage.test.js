import { describe, expect, it } from 'vitest'
import { hourlyCoverage } from './coverage.js'

const minute = 60000, hour = 60 * minute
// a local midnight, so hour boundaries match the util's local clock hours in any timezone
const T = new Date(2026, 0, 5).getTime()
// samples every minute from `from` (inclusive) to `to` (exclusive); views rise a steady 10/min
// with time, so a gap between two series is not itself a jump
const series = (from, to) => Array.from({ length: Math.round((to - from) / minute) }, (_, i) =>
  ({ timestamp: T + from + i * minute, viewCount: 1000 + ((from + i * minute) / minute) * 10 }))

describe('hourly coverage', () => {
  it('is empty without samples', () => {
    expect(hourlyCoverage([], { now: T + 5 * hour })).toEqual([])
  })

  it('marks a fully sampled hour on schedule', () => {
    const rows = hourlyCoverage(series(0, 2 * hour), { intervalSeconds: 60, now: T + 2 * hour - 1 })
    expect(rows.map(row => row.status)).toEqual(['schedule', 'schedule'])
    expect(rows[0].count).toBe(60)
  })

  it('separates a thin hour from an empty one', () => {
    const points = [...series(0, hour), ...series(hour, hour + 10 * minute), ...series(3 * hour, 3 * hour + 30 * minute)]
    const rows = hourlyCoverage(points, { intervalSeconds: 60, now: T + 3 * hour + 30 * minute })
    expect(rows.map(row => row.status)).toEqual(['schedule', 'sparse', 'gap', 'schedule'])
  })

  it('does not mark down the partial first and running hours', () => {
    // tracking starts at :45 and it is now :05 of the next hour
    const rows = hourlyCoverage(series(45 * minute, hour + 5 * minute), { intervalSeconds: 60, now: T + hour + 5 * minute })
    expect(rows.map(row => row.status)).toEqual(['schedule', 'schedule'])
    expect(Math.round(rows[0].expected)).toBe(15)
  })

  it('flags an hour holding a batch flush', () => {
    const points = series(0, 2 * hour)
    const spike = points.findIndex(point => point.timestamp === T + hour + 30 * minute)
    for (let i = spike; i < points.length; i += 1) points[i].viewCount += 50000
    const rows = hourlyCoverage(points, { intervalSeconds: 60, now: T + 2 * hour - 1 })
    expect(rows.map(row => row.status)).toEqual(['schedule', 'batch'])
    expect(rows[1].batches).toBe(1)
  })

  it('keeps only the requested window of hours', () => {
    const rows = hourlyCoverage(series(0, 30 * hour), { intervalSeconds: 300, now: T + 30 * hour - 1, hours: 24 })
    expect(rows).toHaveLength(24)
    expect(rows[0].start).toBe(T + 6 * hour)
  })
})
