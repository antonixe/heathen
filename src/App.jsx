import { lazy, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, DEFAULT_SETTINGS, getAllSettings, setSetting } from './db/db.js'
import { usePoller } from './hooks/usePoller.js'
import { useKeyboard } from './hooks/useKeyboard.js'
import { useTrackSync } from './hooks/useTrackSync.js'
import { useAutoImport } from './hooks/useAutoImport.js'
import Dashboard from './components/Dashboard/Dashboard.jsx'
import AddVideoModal from './components/AddVideo/AddVideoModal.jsx'
import SettingsPanel from './components/Settings/SettingsPanel.jsx'
import TopBar from './components/TopBar/TopBar.jsx'
import { Activity, Import, ListChecks, Pause, Play, Plus, RefreshCw, Settings, SquareStack } from 'lucide-react'
import { Toaster, toast as showToast } from '@/components/motion/animated-toast-stack'
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/motion/alert'

const VideoDetail = lazy(() => import('./components/VideoDetail/VideoDetail.jsx'))
const Watchlist = lazy(() => import('./components/Watchlist/Watchlist.jsx'))
const CompareView = lazy(() => import('./components/CompareView/CompareView.jsx'))
const ImportMarketsModal = lazy(() => import('./components/ImportMarkets/ImportMarketsModal.jsx'))
// the palette and its list virtualizer load on first Ctrl/Cmd+K, not with the first screen
const CommandPalette = lazy(() => import('@/components/motion/command-palette').then(module => ({ default: module.CommandPalette })))

const loading = <div className="loading-fallback" role="status">Loading…</div>

// bad news and milestones are worth reading twice; routine confirmations are not
const TOAST_KIND = { down: ['error', 9000], hit: ['success', 9000], warn: ['warning', 7000] }
const trackName = video => video.customLabel || video.title || video.videoId

function SystemBanner({ variant, title, children, action, onAction }) {
  return <Alert variant={variant} className="rounded-none border-0 border-b border-solid px-[max(20px,calc((100vw-1100px)/2+20px))] py-2 max-[600px]:px-3"
    contentClassName="items-center gap-3 max-[600px]:flex-wrap">
    <AlertIcon className="mt-0" />
    <AlertContent className="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-4 gap-y-0.5 space-y-0">
      <AlertTitle className="text-[13px] font-medium">{title}</AlertTitle>
      <AlertDescription className="text-[12.8px] text-(--ink-2)">{children}</AlertDescription>
    </AlertContent>
    <button type="button" onClick={onAction} className="h-7 pointer-coarse:h-11 shrink-0 rounded-sm border border-(--border-strong) bg-(--control-bg) px-2.5 text-[12.5px] font-medium text-(--text-2) transition-colors hover:bg-(--control-hover) hover:text-foreground focus-visible:outline-1 focus-visible:outline-(--teal-line)">{action}</button>
  </Alert>
}

export default function App() {
  const videos = useLiveQuery(() => db.videos.orderBy('addedAt').reverse().toArray(), [], [])
  const settings = useLiveQuery(() => getAllSettings(), [], DEFAULT_SETTINGS)
  const [view, setView] = useState(null), [addOpen, setAddOpen] = useState(false), [settingsOpen, setSettingsOpen] = useState(false)
  const [detailFocus, setDetailFocus] = useState(null)
  const [watchOpen, setWatchOpen] = useState(false), [compareVideo, setCompareVideo] = useState(null), [paletteOpen, setPaletteOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  // same signature the poller, sync and dialogs already call; beUI's stack does the rest
  const toast = useCallback((title, body, tone) => {
    const [kind, duration] = TOAST_KIND[tone] || [null, 5000]
    const show = kind ? showToast[kind] : showToast
    show(title, { description: body || undefined, duration })
  }, [])
  const pollNow = usePoller(videos, settings.apiKey, settings.pollingPaused, toast)
  // keep the scheduled poller's roster in step with the app's, so it tracks what you track
  useTrackSync(videos, settings.syncUrl, settings.syncToken, toast)
  useAutoImport(settings.autoImport, settings.apiKey, toast)
  // overlays stay mounted once opened so they can animate out; the lazy Watchlist loads on first open
  const watchLoaded = useRef(false)
  if (watchOpen) watchLoaded.current = true
  const compareLoaded = useRef(false)
  if (compareVideo !== null) compareLoaded.current = true
  const importLoaded = useRef(false)
  if (importOpen) importLoaded.current = true
  const paletteLoaded = useRef(false)
  if (paletteOpen) paletteLoaded.current = true
  const closeLayers = useCallback(() => { setAddOpen(false); setSettingsOpen(false); setWatchOpen(false); setCompareVideo(null); setImportOpen(false) }, [])
  const active = videos.filter(video => video.status === 'active')
  // nothing to refresh without a key, while paused, or with an empty board
  const canRefresh = Boolean(settings.apiKey) && !settings.pollingPaused && active.length > 0
  const refresh = useCallback(() => {
    if (!canRefresh) return
    pollNow()
    toast('Refreshing', `${active.length} track${active.length === 1 ? '' : 's'} queued for an immediate poll.`)
  }, [canRefresh, pollNow, active.length, toast])
  // Each tile already derives these from history only it has loaded, so it reports them up rather
  // than the bar re-querying every video. Scalars, so the equality guard stays cheap and loop-free.
  const [vitals, setVitals] = useState({})
  const reportVitals = useCallback((videoId, next) => {
    setVitals(previous => {
      const current = previous[videoId]
      if (current && current.eta === next.eta && current.velocity === next.velocity && current.risk === next.risk) return previous
      return { ...previous, [videoId]: next }
    })
  }, [])
  const roster = useMemo(() => {
    const tracked = new Set(active.map(video => video.videoId))
    let velocity = 0, risk = 0
    for (const [videoId, vital] of Object.entries(vitals)) {
      if (!tracked.has(videoId)) continue
      velocity += vital.velocity || 0
      if (vital.risk) risk += 1
    }
    const upcoming = active.map(video => video.nextPollAt).filter(Boolean).sort((a, b) => a - b)
    return { count: active.length, velocity, risk, nextAt: upcoming[0] ?? null }
  }, [active, vitals])

  const handlers = useMemo(() => ({
    a: () => setAddOpen(true), s: () => setSettingsOpen(true), w: () => setWatchOpen(true), c: () => setCompareVideo({}),
    r: refresh, p: () => setSetting('pollingPaused', !settings.pollingPaused),
    // opens the palette before its code has loaded; after that the palette's own Ctrl/Cmd+K listener
    // owns the shortcut, so a second press closes it
    command: () => { if (!paletteLoaded.current) setPaletteOpen(true) },
    // Escape inside the palette belongs to the palette itself
    escape: paletteOpen ? undefined : view ? () => setView(null) : closeLayers,
  }), [settings.pollingPaused, closeLayers, view, refresh, paletteOpen])
  useKeyboard(handlers)
  const openDetail = (video, options = {}) => { closeLayers(); setDetailFocus(options.focus || null); setView(video) }
  const commandItems = useMemo(() => [
    { id: 'track', label: 'Track YouTube videos', group: 'Actions', hint: 'A', icon: Plus, keywords: ['add', 'video', 'link', 'release'], onSelect: () => setAddOpen(true) },
    { id: 'import', label: 'Import 5050 markets', group: 'Actions', icon: Import, keywords: ['milestone', 'target', 'deadline', 'youtube'], onSelect: () => setImportOpen(true) },
    ...(canRefresh ? [{ id: 'refresh', label: 'Refresh active tracks', group: 'Actions', hint: 'R', icon: RefreshCw, keywords: ['poll', 'update', 'fetch'], onSelect: refresh }] : []),
    { id: 'pause', label: settings.pollingPaused ? 'Resume polling' : 'Pause polling', group: 'Actions', hint: 'P', icon: settings.pollingPaused ? Play : Pause, keywords: ['worker', 'schedule', 'stop'], onSelect: () => setSetting('pollingPaused', !settings.pollingPaused) },
    { id: 'compare', label: 'Compare releases', group: 'Actions', hint: 'C', icon: SquareStack, keywords: ['chart', 'momentum'], onSelect: () => setCompareVideo({}) },
    { id: 'watchlist', label: 'Open watchlist', group: 'Navigation', hint: 'W', icon: ListChecks, keywords: ['library', 'archive'], onSelect: () => setWatchOpen(true) },
    { id: 'settings', label: 'Open settings', group: 'Navigation', hint: 'S', icon: Settings, keywords: ['configuration', 'api key'], onSelect: () => setSettingsOpen(true) },
    // every release is reachable by name, not only the ones scrolled into view
    ...videos.map(video => ({
      id: `open-${video.id}`, label: trackName(video), group: 'Tracks', icon: Activity,
      keywords: [video.channelName, video.videoId, ...(video.tags || [])].filter(Boolean),
      badge: video.status === 'archived' ? <span className="font-mono text-[12px] text-(--text-4)">Archived</span> : undefined,
      onSelect: () => openDetail(video),
    })),
    ...active.map(video => {
      const paused = video.pollState === 'paused'
      return {
        id: `poll-${video.id}`, label: `${paused ? 'Resume' : 'Pause'} ${trackName(video)}`, group: 'Track polling', icon: paused ? Play : Pause,
        keywords: [video.channelName, video.videoId].filter(Boolean),
        onSelect: () => db.videos.update(video.id, { pollState: paused ? 'idle' : 'paused' }),
      }
    }),
  // openDetail only closes layers and sets state, so it is safe to leave out of the deps
  ], [refresh, settings.pollingPaused, canRefresh, videos, active, closeLayers])
  const toaster = <Toaster position="bottom-right" closeButton duration={5000} maxVisible={3} labels={{ region: 'Notifications' }} />
  if (view) {
    const current = videos.find(video => video.id === view.id) || view
    return <><Suspense fallback={loading}><VideoDetail video={current} initialFocus={detailFocus} onClose={() => { setView(null); setDetailFocus(null) }} /></Suspense>{toaster}</>
  }
  return <div className="app-shell">
    <TopBar roster={roster} paused={settings.pollingPaused} live={Boolean(settings.apiKey)}
      onAdd={() => setAddOpen(true)} onRefresh={refresh} canRefresh={canRefresh}
      onWatchlist={() => setWatchOpen(true)} onSettings={() => setSettingsOpen(true)} />
    <div className="dashboard-shortcut"><button type="button" className="palette-trigger" onClick={() => setPaletteOpen(true)} aria-haspopup="dialog"><span>Search actions</span><kbd>Ctrl/Cmd K</kbd></button></div>
    {!settings.apiKey && <SystemBanner variant="destructive" title="No API key" action="Open settings" onAction={() => setSettingsOpen(true)}>
      Polling is stopped until a YouTube Data API key is saved.</SystemBanner>}
    {settings.pollingPaused && <SystemBanner variant="warning" title="Polling paused" action="Resume" onAction={() => setSetting('pollingPaused', false)}>
      All worker timers are stopped.</SystemBanner>}
    <Dashboard videos={active} vitals={vitals} onVitals={reportVitals} onAdd={() => setAddOpen(true)} onOpen={openDetail} onCompare={setCompareVideo} />
    <AddVideoModal open={addOpen} apiKey={settings.apiKey} defaultInterval={settings.defaultPollInterval} videos={videos} onClose={() => setAddOpen(false)} onImport={() => { setAddOpen(false); setImportOpen(true) }} onSettings={() => { setAddOpen(false); setSettingsOpen(true) }} onToast={toast} />
    <SettingsPanel open={settingsOpen} settings={settings} onClose={() => setSettingsOpen(false)} onToast={toast} />
    {importLoaded.current && <Suspense fallback={importOpen ? loading : null}><ImportMarketsModal open={importOpen} apiKey={settings.apiKey} auto={settings.autoImport} autoState={settings.autoImportState} videos={videos} onClose={() => setImportOpen(false)} onSettings={() => { setImportOpen(false); setSettingsOpen(true) }} onToast={toast} /></Suspense>}
    {watchLoaded.current && <Suspense fallback={watchOpen ? loading : null}><Watchlist open={watchOpen} videos={videos} onClose={() => setWatchOpen(false)} onOpen={openDetail} /></Suspense>}
    {compareLoaded.current && <Suspense fallback={compareVideo !== null ? loading : null}><CompareView open={compareVideo !== null} videos={videos} initial={compareVideo?.videoId ? compareVideo : null} onClose={() => setCompareVideo(null)} /></Suspense>}
    {paletteLoaded.current && <Suspense fallback={null}><CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} items={commandItems} recent="velocity-desk-recent-commands"
      placeholder="Search actions and tracks…" emptyMessage="No action or track matches." labels={{ dialog: 'Command palette' }} /></Suspense>}
    {toaster}
  </div>
}
