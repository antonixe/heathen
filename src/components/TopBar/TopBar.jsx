import { useEffect, useState } from 'react'
import { ListChecks, Plus, RefreshCw, Settings } from 'lucide-react'
import { Dock, DockItem } from '@/components/motion/dock'
import { Tooltip } from '@/components/motion/tooltip'
import { metric } from '../../utils/format.js'

const ACTIONS = [
  { id: 'track', label: 'Track video', shortcut: 'A', Icon: Plus },
  { id: 'refresh', label: 'Refresh tracks', shortcut: 'R', Icon: RefreshCw },
  { id: 'watchlist', label: 'Watchlist', shortcut: 'W', Icon: ListChecks },
  { id: 'settings', label: 'Settings', shortcut: 'S', Icon: Settings },
]

// Fingers get 44px targets; a precise pointer keeps the compact 32px dock.
const COARSE = '(pointer: coarse)'
function useDockSize() {
  const [coarse, setCoarse] = useState(() => typeof matchMedia === 'function' && matchMedia(COARSE).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const query = matchMedia(COARSE)
    const update = () => setCoarse(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return coarse ? 44 : 32
}

export default function TopBar({ roster, paused, live, onAdd, onRefresh, canRefresh, onWatchlist, onSettings }) {
  // These are one-off actions, not destinations, so nothing is ever "active": the dock's shared
  // pill follows hover and keyboard focus instead, and the buttons carry no pressed state.
  const [hovered, setHovered] = useState(null)
  const size = useDockSize()

  const atRisk = roster.risk > 0
  const tone = paused ? 'paused' : atRisk ? 'risk' : live ? 'live' : ''
  const actions = { track: onAdd, refresh: onRefresh, watchlist: onWatchlist, settings: onSettings }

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

      <nav aria-label="Quick actions" onPointerLeave={() => setHovered(null)}
        onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHovered(null) }}>
        <Dock size={size} className="items-center gap-0.5 rounded-sm border-border bg-(--panel-raised) p-1 shadow-none backdrop-blur-none">
          {ACTIONS.map(({ id, label, shortcut, Icon }) => {
            const disabled = id === 'refresh' && !canRefresh
            return <DockItem key={id} active={hovered === id}>
              <Tooltip side="bottom" asLabel content={<span className="inline-flex items-center gap-2">
                {/* the tooltip is also the button's name: "Track video, shortcut A" */}
                {label}<span className="sr-only">, shortcut </span><kbd className="font-mono text-[10px] text-muted-foreground">{shortcut}</kbd>
              </span>}>
                <button type="button" onClick={actions[id]} disabled={disabled} aria-keyshortcuts={shortcut}
                  onPointerEnter={event => { if (event.pointerType === 'mouse' && !disabled) setHovered(id) }}
                  onFocus={() => setHovered(id)}
                  className={`flex size-full items-center justify-center rounded-sm outline-none transition-colors duration-150
                    focus-visible:ring-1 focus-visible:ring-(--teal-line) disabled:cursor-not-allowed disabled:opacity-45
                    ${id === 'track' ? 'text-(--teal) hover:text-(--teal-hi)' : 'text-(--text-3) hover:text-foreground'}`}>
                  <Icon aria-hidden="true" className="size-[17px]" strokeWidth={1.7} />
                </button>
              </Tooltip>
            </DockItem>
          })}
        </Dock>
      </nav>
    </div>
  </header>
}
