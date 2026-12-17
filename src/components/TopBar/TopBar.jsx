import { useRef, useState } from 'react'
import { metric } from '../../utils/format.js'

function AddIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
}

function RefreshIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5" /><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" /></svg>
}

function WatchlistIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r=".8" /><circle cx="4" cy="12" r=".8" /><circle cx="4" cy="18" r=".8" /></svg>
}

function SettingsIcon() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" /><circle cx="12" cy="12" r="3" /></svg>
}

const ACTIONS = [
  { id: 'track', label: 'Track video', shortcut: 'A', Icon: AddIcon },
  { id: 'refresh', label: 'Refresh tracks', shortcut: 'R', Icon: RefreshIcon },
  { id: 'watchlist', label: 'Watchlist', shortcut: 'W', Icon: WatchlistIcon },
  { id: 'settings', label: 'Settings', shortcut: 'S', Icon: SettingsIcon },
]

export default function TopBar({ roster, paused, live, onAdd, onRefresh, canRefresh, onWatchlist, onSettings }) {
  const [highlight, setHighlight] = useState(null)
  const dockRef = useRef(null)
  // The shared pill follows hover or keyboard focus, like beUI's Dock indicator.
  const moveHighlight = event => {
    const dock = dockRef.current
    if (!dock) return
    const dockRect = dock.getBoundingClientRect()
    const itemRect = event.currentTarget.getBoundingClientRect()
    setHighlight({ left: itemRect.left - dockRect.left, width: itemRect.width })
  }
  const clearHighlight = () => setHighlight(null)

  const atRisk = roster.risk > 0
  const tone = paused ? 'paused' : atRisk ? 'risk' : live ? 'live' : ''
  const actions = {
    track: onAdd,
    refresh: onRefresh,
    watchlist: onWatchlist,
    settings: onSettings,
  }

  return <header className="topbar">
    <div className="topbar-inner">
      <div className="brand"><b>VELOCITY</b></div>

      <div className="vitals">
        {roster.count > 0 && <>
          <i className={`pulse ${tone}`} aria-hidden="true" />
          <b>{metric(roster.velocity)}</b>
          <span>v/min</span>
          <em className={atRisk ? 'risk' : ''}>
            {atRisk ? `${roster.risk} at risk` : `${roster.count} track${roster.count === 1 ? '' : 's'}`}
          </em>
        </>}
      </div>

      <nav className="action-dock" aria-label="Quick actions" ref={dockRef}
        onPointerLeave={() => { if (!dockRef.current?.querySelector('.dock-item:focus-visible')) clearHighlight() }}
        onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) clearHighlight() }}>
        <span className={`dock-highlight${highlight ? ' visible' : ''}`} aria-hidden="true"
          style={highlight ? { '--dock-left': `${highlight.left}px`, '--dock-width': `${highlight.width}px` } : undefined} />
        {ACTIONS.map(({ id, label, shortcut, Icon }) => <button key={id} type="button"
          className={`dock-item${id === 'track' ? ' dock-item-primary' : ''}`}
          onClick={actions[id]} disabled={id === 'refresh' && !canRefresh}
          aria-label={`${label} (${shortcut})`}
          onPointerEnter={event => { if (event.pointerType === 'mouse') moveHighlight(event) }}
          onFocus={moveHighlight}>
          <Icon />
          <span className="dock-tip" aria-hidden="true">{label}<kbd>{shortcut}</kbd></span>
        </button>)}
      </nav>
    </div>
  </header>
}
