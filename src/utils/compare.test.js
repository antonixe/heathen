import { describe, expect, it } from 'vitest'
import { alignGains, elapsedLabel } from './compare.js'

const minute = 60000
const track = (start, minutes, perMinute, base = 1000) =>
  Array.from({ length: minutes + 1 }, (_, i) => ({ timestamp: start + i * minute, viewCount: base + i * perMinute }))

describe('aligned comparison', () => {
  it('labels elapsed time compactly', () => {
    expect(elapsedLabel(0)).toBe('+0')
    expect(elapsedLabel(45)).toBe('+45m')
    expect(elapsedLabel(90)).toBe('+1h 30m')
    expect(elapsedLabel(120)).toBe('+2h')
    expect(elapsedLabel(1440 + 360)).toBe('+1d 6h')
  })

  it('aligns releases of different ages to their own first sample', () => {
    const older = track(Date.UTC(2026, 0, 1), 240, 10, 50000)
    const newer = track(Date.UTC(2026, 5, 1), 120, 20)
    const { categories, values, stepMinutes } = alignGains([older, newer])
    expect(stepMinutes).toBe(5)
    expect(categories).toHaveLength(49)
    expect(categories[12]).toBe('+1h')
    expect(values[0][0]).toBe(0)
    expect(values[0][12]).toBe(600)
    expect(values[1][12]).toBe(1200)
    expect(values[1][24]).toBe(2400)
    expect(values[1][25]).toBeNull()
    expect(values[0][48]).toBe(2400)
  })

  it('interpolates between sparse samples', () => {
    const sparse = [{ timestamp: 0, viewCount: 0 }, { timestamp: 60 * minute, viewCount: 600 }]
    const { values, stepMinutes } = alignGains([sparse])
    expect(stepMinutes).toBe(5)
    expect(values[0][6]).toBe(300)
  })

  it('widens the step for long histories', () => {
    const long = track(0, 14 * 1440, 1)
    const { categories, stepMinutes } = alignGains([long])
    expect(stepMinutes).toBe(720)
    expect(categories.at(-1)).toBe('+14d')
  })

  it('leaves releases without two samples empty', () => {
    const { values } = alignGains([track(0, 30, 1), [{ timestamp: 0, viewCount: 5 }]])
    expect(values[1].every(value => value === null)).toBe(true)
  })
})
