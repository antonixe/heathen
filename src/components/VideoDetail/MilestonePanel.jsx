import { useState } from 'react'
import { db } from '../../db/db.js'
import { getMilestoneProbability } from '../../utils/probability.js'
import { getTimeToMilestone, hasEnoughHistory } from '../../utils/velocity.js'
import ProbabilityBadge from '../shared/ProbabilityBadge.jsx'
import { compact } from '../../utils/format.js'
import { Input } from '@/components/motion/input'

export default function MilestonePanel({ videoId, points, milestones, focusAdd = false }) {
  const [target, setTarget] = useState(''), [deadline, setDeadline] = useState('')
  // local end-of-today; toISOString would shift by the tz offset
  const tonight = () => setDeadline(new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10) + 'T23:59')
  const add = async event => {
    event.preventDefault(); const count = Number(target)
    if (!Number.isFinite(count) || count <= 0) return
    await db.milestones.add({ videoId, targetCount: count, deadlineTimestamp: deadline ? new Date(deadline).getTime() : null, label: '', hitAt: null, createdAt: Date.now() })
    setTarget(''); setDeadline('')
  }
  return <section className="detail-section milestone-section"><h3>Milestones</h3><div className="milestone-list">{milestones.map(item => {
    const probability = item.deadlineTimestamp && hasEnoughHistory(points) ? getMilestoneProbability(points, item.targetCount, item.deadlineTimestamp) : null
    const eta = hasEnoughHistory(points) ? getTimeToMilestone(points, item.targetCount, points.at(-1)?.viewCount) : null
    return <article className={item.hitAt ? 'is-hit' : ''} key={item.id}><div><b>{item.targetCount.toLocaleString()}</b><span>{item.deadlineTimestamp ? `Deadline ${new Date(item.deadlineTimestamp).toLocaleString()}` : 'No deadline'}</span></div>{probability && <div className="milestone-projection"><span>Projected at deadline</span><b className={probability.projectedAtDeadline >= item.targetCount ? '' : 'short'}>{probability.projectedAtDeadline.toLocaleString()} <i>{compact(probability.projectedRange.low)}–{compact(probability.projectedRange.high)}</i></b></div>}<div className="milestone-meta">{probability && <ProbabilityBadge {...probability} />}<span className="milestone-eta">{item.hitAt ? `Hit ${new Date(item.hitAt).toLocaleString()}` : eta ? `ETA ${new Date(eta.estimatedAt).toLocaleString()}` : hasEnoughHistory(points) ? 'No ETA' : 'Needs 15 min of data'}</span><button className="plain" onClick={() => db.milestones.delete(item.id)} aria-label="Remove milestone">×</button></div></article>
  })}{!milestones.length && <p className="help">No targets defined.</p>}</div><details className="add-milestone" open={focusAdd}><summary>+ Add milestone</summary><form className="milestone-form" onSubmit={add}><Input label="Target views" autoFocus={focusAdd} type="number" min="1" inputMode="numeric" value={target} onChange={setTarget} placeholder="1,000,000" /><Input label="Deadline (optional)" type="datetime-local" value={deadline} onChange={setDeadline} /><button type="button" className="plain" onClick={tonight}>Tonight</button><button className="primary">Add target</button></form></details></section>
}
