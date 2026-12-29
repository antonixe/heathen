import { extractVideoId } from './youtube.js'

// Reads market pages under `root` one at a time: this is a person reading a few pages, not a crawl.
// Shared by the import dialog and the bookmark. The bookmark turns it into text with toString(), so
// it must stay self-contained: no imports and no names from this module.
export async function readMarkets(root, only, onProgress) {
  const page = async path => {
    const response = await fetch(root + path)
    if (!response.ok) throw new Error('HTTP ' + response.status)
    return response.text()
  }
  // each page streams its data as JSON strings; joined up, the market is the object after "d":
  const readMarket = html => {
    const text = [...html.matchAll(/self\.__next_f\.push\((\[1,"(?:[^"\\]|\\.)*"\])\)/g)].map(match => JSON.parse(match[1])[1]).join('')
    const start = text.indexOf('"d":{"id":') + 4
    if (start < 4) return null
    let depth = 0, quoted = false
    for (let i = start; i < text.length; i += 1) {
      const char = text[i]
      if (quoted) { if (char === '\\') i += 1; else if (char === '"') quoted = false }
      else if (char === '"') quoted = true
      else if (char === '{') depth += 1
      else if (char === '}') { depth -= 1; if (!depth) return JSON.parse(text.slice(start, i + 1)) }
    }
    return null
  }
  const slugs = only ? [only] : [...new Set([...(await page('c/youtube')).matchAll(/\/market\/([a-z0-9-]+)/g)].map(match => match[1]))]
  const markets = []
  let failed = 0
  for (const slug of slugs) {
    try {
      const market = readMarket(await page('market/' + slug))
      if (!market) throw new Error('unreadable')
      markets.push({ title: market.title, rule: market.criteria, video: market.tracked ? market.tracked.url : null, endsAt: market.endsAt, status: market.status })
    } catch { failed += 1 }
    onProgress(markets.length + failed, slugs.length)
  }
  if (!markets.length) throw new Error('No markets could be read.')
  return { failed, text: JSON.stringify({ source: '5050', markets }) }
}

// The fallback for when neither Vite's proxy nor the Vercel function can read 5050: a bookmark the user clicks on
// 5050markets.com. Self-contained like readMarkets, which it is handed as an argument.
export async function marketHelper(read) {
  if (!/(^|\.)5050markets\.com$/.test(location.hostname)) { alert('Open 5050markets.com first, then click this bookmark.'); return }
  const root = (location.pathname.match(/^\/[a-z]{2}(?=\/|$)/) || ['/ke'])[0] + '/v2/'
  const box = document.createElement('div')
  box.style.cssText = 'position:fixed;z-index:2147483647;top:16px;right:16px;width:min(360px,calc(100vw - 32px));box-sizing:border-box;padding:16px;background:#14181c;color:#fff;border:1px solid #555;font:14px/1.5 sans-serif'
  const note = document.createElement('p')
  note.style.cssText = 'margin:0 0 12px'
  note.textContent = 'Reading YouTube markets…'
  box.append(note)
  document.body.append(box)
  const button = (label, onClick) => {
    const node = document.createElement('button')
    node.textContent = label
    node.style.cssText = 'margin:0 8px 0 0;padding:8px 12px;background:#fff;color:#111;border:0;font:inherit;cursor:pointer'
    node.onclick = onClick
    box.append(node)
    return node
  }
  try {
    const result = await read(root, null, (done, total) => { note.textContent = 'Read ' + done + ' of ' + total + ' markets…' })
    note.textContent = 'Markets read' + (result.failed ? ', ' + result.failed + ' failed' : '') + '. Copy them, then paste into Velocity.'
    const field = document.createElement('textarea')
    field.readOnly = true
    field.value = result.text
    field.style.cssText = 'display:block;width:100%;height:80px;margin:0 0 12px;box-sizing:border-box;font:12px monospace'
    box.append(field)
    const copy = button('Copy', async () => {
      field.select()
      try { await navigator.clipboard.writeText(field.value); copy.textContent = 'Copied' }
      catch { copy.textContent = document.execCommand('copy') ? 'Copied' : 'Press Ctrl+C' }
    })
  } catch (error) { note.textContent = 'Import failed: ' + error.message }
  button('Close', () => box.remove())
}

export const helperLink = () => `javascript:${encodeURIComponent(`(${marketHelper.toString()})(${readMarkets.toString()})`)}`

export const MARKETS_URL = 'https://5050markets.com/ke/v2/c/youtube'

// A link to one market reads that market; any other 5050 link reads the whole YouTube list.
export function parseMarketLink(text) {
  const match = /^(?:https?:\/\/)?(?:www\.)?5050markets\.com(\/\S*)?$/i.exec(String(text ?? '').trim())
  if (!match) return null
  const path = match[1] ?? ''
  return { root: `/5050/${/^\/([a-z]{2})(?=\/|$)/.exec(path)?.[1] ?? 'ke'}/v2/`, only: /\/market\/([a-z0-9-]+)/.exec(path)?.[1] ?? null }
}

const keyOf = row => `${row.videoId}|${row.targetCount}|${row.deadlineTimestamp}`

// The target comes from the settlement rule, not the title: titles round ("113.3M") and hold other
// numbers ("JUICE 4K"). A rule worded any other way is reported as skipped, never guessed at.
const RULE = /\breaches ([\d,]+) or more views\b/i

// "Today" is Kenya's date, because that is the clock 5050 sets its deadlines by.
const kenyaDate = timestamp => new Date(timestamp).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' })

// 5050 posts most of a day's targets at about 03:01 Kenyan time, so midnight would find nearly
// nothing. If they are late or a page fails, try again every half hour, but only a few times.
const AUTO_FROM = 3 * 60 + 10, AUTO_RETRY = 30 * 60000, AUTO_TRIES = 6
const kenyaMinutes = timestamp => (Math.floor(timestamp / 60000) + 180) % 1440   // UTC+3, no DST

export function autoImportDue(state, now) {
  if (kenyaMinutes(now) < AUTO_FROM) return false
  if (state?.day !== kenyaDate(now)) return true
  return !state.done && state.tries < AUTO_TRIES && now - state.at >= AUTO_RETRY
}

export function beginAutoImport(state, now) {
  const day = kenyaDate(now)
  return { day, tries: state?.day === day ? state.tries + 1 : 1, at: now, done: false, result: 'interrupted' }
}

const NOT_MARKETS = 'Paste a 5050markets.com link, or the text the bookmark copies.'

export function parseMarkets(text, now = Date.now()) {
  let payload
  try { payload = JSON.parse(text) } catch { throw new Error(NOT_MARKETS) }
  if (payload?.source !== '5050' || !Array.isArray(payload.markets)) throw new Error(NOT_MARKETS)
  const seen = new Set()
  return payload.markets.map(market => {
    const targetCount = Number(RULE.exec(String(market?.rule ?? ''))?.[1].replaceAll(',', ''))
    const row = { title: String(market?.title ?? 'Untitled market'), videoId: extractVideoId(market?.video), targetCount, deadlineTimestamp: Number(market?.endsAt) }
    row.key = keyOf(row)
    if (!row.videoId || !(targetCount > 0)) row.skip = 'not a view target'
    else if (market.status !== 'open' || !(row.deadlineTimestamp > now)) row.skip = 'closed'
    else if (kenyaDate(row.deadlineTimestamp) !== kenyaDate(now)) row.skip = 'not due today'
    else if (seen.has(row.key)) row.skip = 'duplicate'
    seen.add(row.key)
    return row
  })
}

export const milestoneKey = keyOf

// Tracks the import brought in whose every target is hit or past its deadline. A track without a
// 5050 target was added by hand, so it is never listed, and neither is one with any target still open.
export function finishedTracks(milestones, now = Date.now()) {
  const open = new Set(), imported = new Set()
  for (const row of milestones) {
    if (row.label === '5050') imported.add(row.videoId)
    if (!row.hitAt && (row.deadlineTimestamp ?? Infinity) > now) open.add(row.videoId)
  }
  return [...imported].filter(videoId => !open.has(videoId))
}

// The one milestone a tile or chart should speak for. Repeating markets leave a trail of finished
// rounds, so: the soonest target still in play, then open-ended ones, then the last to finish.
export function currentMilestone(milestones, now = Date.now()) {
  const due = row => row.deadlineTimestamp ?? Infinity
  const open = milestones.filter(row => !row.hitAt && due(row) > now)
  if (open.length) return open.reduce((best, row) => due(row) < due(best) ? row : best)
  const ended = row => row.deadlineTimestamp ?? row.hitAt ?? 0
  return milestones.length ? milestones.reduce((best, row) => ended(row) > ended(best) ? row : best) : null
}
