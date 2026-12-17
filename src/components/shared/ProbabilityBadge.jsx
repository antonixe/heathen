import { AnimatedBadge } from '@/components/motion/animated-badge'

const BARS = { high: 3, medium: 2, low: 1 }
const HEIGHTS = ['h-[3px]', 'h-[5px]', 'h-2']

export default function ProbabilityBadge({ probability, confidence = 'low' }) {
  const percent = Math.round((probability || 0) * 100)
  const status = percent >= 70 ? 'success' : percent >= 40 ? 'warning' : 'danger'
  const filled = BARS[confidence] ?? 1
  // the percentage alone hid how much history it rests on: 67% off three samples read the same
  // as 67% off a fitted curve over four days
  return <AnimatedBadge status={status} size="sm" showIcon={false} contentKey={percent} title={`${percent}% · ${confidence} confidence`}
    className="h-[18px] gap-1.5 px-1.5 font-mono text-[10.5px]">
    {percent}%
    <span className="inline-flex h-2 items-end gap-px" role="img" aria-label={`${confidence} confidence`}>
      {HEIGHTS.map((height, n) => <span key={n} className={`w-0.5 rounded-[1px] bg-current ${height} ${n < filled ? 'opacity-100' : 'opacity-30'}`} />)}
    </span>
  </AnimatedBadge>
}
