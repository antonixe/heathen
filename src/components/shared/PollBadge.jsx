import { AnimatedBadge } from '@/components/motion/animated-badge'

// Worker poll states → badge status and label. Icon and text both change, so state never
// rests on hue alone (PRODUCT.md accessibility).
// 'polling' is the worker's healthy state (last poll succeeded), not a fetch in flight, so it
// reads as a calm green check with the interval rather than a spinner on every row.
const STATES = {
  paused: ['warning', 'Paused'],
  quota: ['warning', 'Quota'],
  error: ['danger', 'Error'],
  'not-found': ['danger', 'Not found'],
}

export default function PollBadge({ state = 'idle', interval = 60, className = '' }) {
  const [status, label] = STATES[state] || [state === 'polling' ? 'success' : 'neutral', `${interval}s`]
  const spoken = state === 'polling' ? `Live, polling every ${interval} seconds`
    : state === 'idle' ? `Waiting for first poll, every ${interval} seconds` : `Polling ${label.toLowerCase()}`
  return <AnimatedBadge status={status} size="sm" contentKey={label} role="img" aria-label={spoken}
    className={`h-[18px] gap-1 px-1.5 font-mono text-[10.5px] [&_svg]:size-3 ${className}`}>{label}</AnimatedBadge>
}
