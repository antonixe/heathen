import { afterEach, describe, expect, it, vi } from 'vitest'
import { autoImportDue, beginAutoImport, currentMilestone, finishedTracks, helperLink, parseMarketLink, parseMarkets } from './markets.js'

const now = Date.UTC(2026, 11, 29, 9), later = now + 3600000
const market = (over = {}) => ({
  title: 'Will "JUICE 4K" by MR RIGHT get to 65.25k views by December 29th?',
  rule: "This market resolves to 'Yes' if the video reaches 65,250 or more views by 11:59 PM EAT on December 29, 2026, otherwise 'No'.",
  video: 'https://www.youtube.com/watch?v=PK7qTlqQq8E', endsAt: later, status: 'open', ...over,
})
const paste = (...markets) => JSON.stringify({ source: '5050', markets })

describe('parseMarkets', () => {
  it('takes the exact target from the rule, not the rounded title', () =>
    expect(parseMarkets(paste(market()), now)[0]).toMatchObject({ videoId: 'PK7qTlqQq8E', targetCount: 65250, deadlineTimestamp: later }))
  it('skips upload markets, closed markets and repeats, and says why', () => {
    const upload = market({ rule: 'publishes at least one new video', video: 'https://www.youtube.com/channel/UCvA_SWl8Ti3hvbmJyrLFqZQ' })
    const rows = parseMarkets(paste(market(), market(), upload, market({ endsAt: now - 1 }), market({ status: 'resolved' })), now)
    expect(rows.map(row => row.skip)).toEqual([undefined, 'duplicate', 'not a view target', 'closed', 'closed'])
  })
  it('takes only deadlines that fall today in Kenya', () => {
    const at = (day, hour, minute) => market({ endsAt: Date.UTC(2026, 11, day, hour, minute) })
    // 23:59 in Nairobi is 20:59 UTC; 21:00 UTC is already tomorrow there
    expect(parseMarkets(paste(at(29, 20, 59), at(29, 21, 0), at(31, 20, 59)), now).map(row => row.skip)).toEqual([undefined, 'not due today', 'not due today'])
  })
  it('rejects anything else that gets pasted', () => {
    expect(() => parseMarkets('hello', now)).toThrow('bookmark')
    expect(() => parseMarkets('{"markets":[]}', now)).toThrow('bookmark')
  })
})

describe('parseMarketLink', () => {
  it('reads the list or one market', () => {
    expect(parseMarketLink(' https://5050markets.com/ke/v2/c/youtube ')).toEqual({ root: '/5050/ke/v2/', only: null })
    expect(parseMarketLink('5050markets.com')).toEqual({ root: '/5050/ke/v2/', only: null })
    expect(parseMarketLink('https://5050markets.com/ke/v2/market/one-1?ref=x')).toEqual({ root: '/5050/ke/v2/', only: 'one-1' })
  })
  it('ignores other sites and other text', () => {
    for (const text of ['https://evil.com/5050markets.com', 'https://5050markets.com.evil.com/ke', '{"source":"5050"}', '']) expect(parseMarketLink(text)).toBeNull()
  })
})

describe('autoImportDue', () => {
  const kenya = (day, hour, minute) => Date.UTC(2026, 11, day, hour - 3, minute)
  const ran = beginAutoImport(null, kenya(29, 3, 10))
  it('waits until the targets are posted', () =>
    expect([kenya(29, 0, 0), kenya(29, 3, 9), kenya(29, 3, 10), kenya(29, 18, 0)].map(at => autoImportDue(null, at))).toEqual([false, false, true, true]))
  it('runs once a day', () => {
    const done = { ...ran, done: true }
    expect([kenya(29, 12, 0), kenya(30, 0, 5), kenya(30, 3, 10)].map(at => autoImportDue(done, at))).toEqual([false, false, true])
  })
  it('retries an unfinished day every half hour, then gives up until tomorrow', () => {
    expect([autoImportDue(ran, kenya(29, 3, 39)), autoImportDue(ran, kenya(29, 3, 40))]).toEqual([false, true])
    let state = null, runs = 0
    for (let minute = 0; minute < 1260; minute += 1) {
      const at = kenya(29, 3, minute)
      if (autoImportDue(state, at)) { state = beginAutoImport(state, at); runs += 1 }
    }
    expect(runs).toBe(6)
    expect(autoImportDue(state, kenya(30, 3, 10))).toBe(true)
  })
})

describe('finishedTracks', () => {
  const row = (videoId, over) => ({ videoId, label: '5050', hitAt: null, deadlineTimestamp: now - 1, ...over })
  it('lists imported tracks that were missed or hit', () =>
    expect(finishedTracks([row('missed'), row('hit', { hitAt: now - 5, deadlineTimestamp: later })], now)).toEqual(['missed', 'hit']))
  it('leaves tracks with a new round or an open-ended target', () =>
    expect(finishedTracks([row('a'), row('a', { deadlineTimestamp: later }), row('b'), row('b', { label: '', deadlineTimestamp: null })], now)).toEqual([]))
  it('leaves tracks added by hand', () => expect(finishedTracks([row('mine', { label: '' })], now)).toEqual([]))
})

describe('currentMilestone', () => {
  const old = { id: 1, deadlineTimestamp: now - 1 }, next = { id: 2, deadlineTimestamp: later }, open = { id: 3, deadlineTimestamp: null }
  it('moves on from finished rounds', () => expect(currentMilestone([old, open, next], now)).toBe(next))
  it('passes over a target already hit', () => expect(currentMilestone([{ ...next, hitAt: now }, open], now)).toBe(open))
  it('keeps the last round when nothing is in play', () => expect(currentMilestone([{ id: 0, deadlineTimestamp: now - 9 }, old], now)).toBe(old))
  it('has nothing to say without milestones', () => expect(currentMilestone([], now)).toBeNull())
})

describe('marketHelper', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('reads markets from page data split across chunks, as standalone code', async () => {
    const data = `x{"d":${JSON.stringify({ id: 'a', title: 'A "quoted" } title', criteria: market().rule, status: 'open', endsAt: later, tracked: { url: market().video } })}}`
    const chunk = part => `<script>self.__next_f.push(${JSON.stringify([1, part])})</script>`
    const pages = { '/ke/v2/c/youtube': '<a href="/ke/v2/market/one-1">', '/ke/v2/market/one-1': chunk(data.slice(0, 40)) + chunk(data.slice(40)) }
    const nodes = []
    const element = () => { const node = { style: {}, append() {} }; nodes.push(node); return node }
    vi.stubGlobal('location', { hostname: '5050markets.com', pathname: '/ke/v2' })
    vi.stubGlobal('document', { createElement: element, body: { append() {} } })
    vi.stubGlobal('fetch', async path => ({ ok: true, text: async () => pages[path] }))
    await new Function(`return ${decodeURIComponent(helperLink().slice('javascript:'.length))}`)()
    const copied = nodes.find(node => node.readOnly).value
    expect(parseMarkets(copied, now)[0]).toMatchObject({ title: 'A "quoted" } title', targetCount: 65250 })
  })
})
