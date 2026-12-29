import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CenterMorphModal, CenterMorphModalContent } from '@/components/motion/center-morph-modal'
import { Switch } from '@/components/motion/switch'
import { db, POLL_INTERVALS, setSetting } from '../../db/db.js'
import { importMarkets } from '../../db/importMarkets.js'
import { helperLink, MARKETS_URL, milestoneKey, parseMarketLink, parseMarkets, readMarkets } from '../../utils/markets.js'

const DAILY_QUOTA = 10000
const perDay = seconds => 86400 / (seconds || 60)
const when = timestamp => new Date(timestamp).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function ImportMarketsModal({ open, onClose, ...props }) {
  return <CenterMorphModal open={open} onOpenChange={next => { if (!next) onClose() }} labels={{ close: 'Close import dialog' }}>
    <CenterMorphModalContent ariaLabel="Import 5050 markets" className="max-w-[560px]">
      <ImportForm onClose={onClose} {...props} />
    </CenterMorphModalContent>
  </CenterMorphModal>
}

function ImportForm({ apiKey, auto, autoState, videos, onClose, onSettings, onToast }) {
  const [text, setText] = useState(''), [off, setOff] = useState(() => new Set())
  // every track costs one unit per poll, so a board of daily markets starts on the slowest interval
  const [interval, setIntervalValue] = useState(300), [busy, setBusy] = useState(false)
  const milestones = useLiveQuery(() => db.milestones.toArray(), [], [])
  // React refuses to render javascript: links, so the bookmark's address is set on the element
  const bookmark = useCallback(node => node?.setAttribute('href', helperLink()), [])

  // a pasted link is read through the app's own server; `loaded` is what came back for it
  const isLink = Boolean(parseMarketLink(text))
  const [loaded, setLoaded] = useState(null), [progress, setProgress] = useState(''), [attempt, setAttempt] = useState(0)
  useEffect(() => {
    setLoaded(null); setProgress('')
    const link = parseMarketLink(text)
    if (!link) return
    let stale = false
    setProgress('Reading 5050…')
    // the pause keeps a link being typed or edited from sending a request per keystroke
    const timer = setTimeout(async () => {
      try {
        const result = await readMarkets(link.root, link.only, (done, total) => { if (!stale) setProgress(`Read ${done} of ${total} markets…`) })
        if (!stale) setLoaded({ text: result.text, failed: result.failed })
      } catch { if (!stale) setLoaded({ error: 'Could not read 5050 from here. Try again, or use the bookmark below.' }) }
      if (!stale) setProgress('')
    }, 400)
    return () => { stale = true; clearTimeout(timer) }
  }, [text, attempt])

  const { rows, error } = useMemo(() => {
    if (isLink && loaded?.error) return { rows: [], error: loaded.error }
    const source = isLink ? loaded?.text : text
    if (!source?.trim()) return { rows: [], error: '' }
    try { return { rows: parseMarkets(source), error: '' } } catch (cause) { return { rows: [], error: cause.message } }
  }, [text, isLink, loaded])
  const known = useMemo(() => new Set(milestones.map(milestoneKey)), [milestones])
  const noteFor = row => row.skip || (known.has(row.key) ? 'already added' : '')
  const chosen = rows.filter(row => !noteFor(row) && !off.has(row.key))
  const tracked = new Map(videos.map(video => [video.videoId, video]))
  const newIds = new Set(chosen.map(row => row.videoId).filter(id => !tracked.has(id)))
  const resumed = new Set(chosen.map(row => row.videoId).filter(id => tracked.has(id) && tracked.get(id).status !== 'active'))
  const units = Math.round(newIds.size * perDay(interval) + videos
    .filter(video => video.status === 'active' || resumed.has(video.videoId))
    .reduce((sum, video) => sum + perDay(video.pollInterval), 0))
  const needsKey = newIds.size > 0 && !apiKey

  const edit = value => { setText(value); setOff(new Set()) }
  const toggle = key => setOff(previous => { const next = new Set(previous); if (!next.delete(key)) next.add(key); return next })
  const copyAddress = async () => {
    try { await navigator.clipboard.writeText(helperLink()); onToast('Bookmark address copied', 'Paste it as the address of a new bookmark.') }
    catch { onToast('Copy failed', 'Drag the bookmark to your bookmarks bar instead.', 'down') }
  }
  const submit = async event => {
    event.preventDefault()
    setBusy(true)
    try {
      const result = await importMarkets(chosen, { apiKey, pollInterval: interval })
      onToast('Markets imported', `${result.milestones} milestone${result.milestones === 1 ? '' : 's'} added, ${result.tracks} new track${result.tracks === 1 ? '' : 's'}.`)
      if (result.unavailable) onToast('Some videos were left out', `YouTube did not return ${result.unavailable}.`, 'warn')
      onClose()
    } catch (cause) { onToast('Import failed', cause.message, 'down'); setBusy(false) }
  }

  return <form className="add-modal sheet app-scope" onSubmit={submit}>
    <header><div><h2>Import 5050 markets</h2></div></header>

    <div className="field">
      <button type="button" className="primary w-full" disabled={Boolean(progress)} onClick={() => { edit(MARKETS_URL); setAttempt(value => value + 1) }}>{progress || "Get today's YouTube markets"}</button>
    </div>

    <div className="field">
      <Switch checked={auto} onCheckedChange={value => setSetting('autoImport', value)} label="Import automatically every day"
        className="gap-2 [&_label]:text-[13px] [&_label]:text-(--text-2)" />
      <p className="help m-0">Runs at 03:10 Kenyan time, just after 5050 posts the day's targets, while this app is open. If it was closed, it runs when you next open it. Imported songs with no target left are then archived.</p>
      {auto && !apiKey && <p className="help m-0">Waiting for an API key.</p>}
      {auto && autoState && <p className="help m-0">Last run {when(autoState.at)}: {autoState.result}.</p>}
    </div>

    <label>Or paste a 5050 link<textarea rows="2" style={{ minHeight: 60 }} value={text} onChange={event => edit(event.target.value)} placeholder={MARKETS_URL} spellCheck="false" /></label>

    {loaded?.failed > 0 && <p className="inline-warn">{loaded.failed} market{loaded.failed === 1 ? '' : 's'} could not be read.</p>}

    {rows.length > 0 && !rows.some(row => !row.skip) && <p className="inline-warn">None of these are open view targets due today.</p>}

    {error && <div className="inline-error" role="alert">{error}</div>}

    {rows.length > 0 && <div className="validation-list" style={{ maxHeight: 260 }}>{rows.map((row, index) => {
      const note = noteFor(row)
      return <label key={`${row.key}-${index}`} className={`flex min-h-[44px] items-center gap-3 border-b border-(--border-soft) px-3 py-1.5 text-[13px] last:border-b-0 ${note ? 'text-(--text-4)' : ''}`}>
        <input type="checkbox" className="size-4 flex-none" disabled={Boolean(note)} checked={!note && !off.has(row.key)} onChange={() => toggle(row.key)} />
        <span className="min-w-0 flex-1" style={{ width: 'auto', fontFamily: 'inherit' }}>{row.title}</span>
        <em className="text-right">{note || <>{row.targetCount.toLocaleString()}<br />{when(row.deadlineTimestamp)}</>}</em>
      </label>
    })}</div>}

    {newIds.size > 0 && <div className="field">
      <span>Poll interval for new tracks</span>
      <div className="segmented spread" role="group" aria-label="Poll interval for new tracks">
        {POLL_INTERVALS.map(([value, name]) => <button key={value} type="button" aria-pressed={interval === value}
          className={interval === value ? 'active' : ''} onClick={() => setIntervalValue(value)}>{name}</button>)}
      </div>
    </div>}
    {chosen.length > 0 && <p className={units > DAILY_QUOTA ? 'inline-warn' : 'help mx-4 my-0'}>
      Left open all day, your tracks would use about {units.toLocaleString()} of {DAILY_QUOTA.toLocaleString()} YouTube quota units.</p>}

    {needsKey && <div className="inline-error">API key required for new tracks. <button type="button" className="link" onClick={onSettings}>Open settings</button></div>}

    {!rows.length && <details className="m-4 text-[13px] text-(--text-3)">
      <summary className="cursor-pointer pointer-coarse:py-3">If that does not work, use a bookmark</summary>
      <ol className="mt-2 flex list-decimal flex-col gap-2 pl-5 text-(--text-2)">
        <li>Once only: drag <a ref={bookmark} onClick={event => event.preventDefault()} className="inline-flex items-center font-medium text-(--teal) underline pointer-coarse:min-h-11">5050 to Velocity</a> to your bookmarks bar, or <button type="button" className="link" onClick={copyAddress}>copy its address</button>.</li>
        <li>Open <a href={MARKETS_URL} target="_blank" rel="noreferrer" className="inline-flex items-center text-(--teal) underline pointer-coarse:min-h-11">5050's YouTube markets</a>, click the bookmark, then Copy.</li>
        <li>Paste the result above.</li>
      </ol>
    </details>}

    <footer>
      <span>{!rows.length ? 'No markets yet' : `${newIds.size} new track${newIds.size === 1 ? '' : 's'}`}</span>
      <button className="primary" disabled={!chosen.length || busy || needsKey}>{busy ? 'Importing…' : `Import ${chosen.length || ''} market${chosen.length === 1 ? '' : 's'}`}</button>
    </footer>
  </form>
}
