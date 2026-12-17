import { useRef, useState } from 'react'

const GLYPH = { up: '▲', down: '▼', hit: '★', warn: '!' }

export default function ToastStack({ toasts, dismiss }) {
  const [gesture, setGesture] = useState(null)
  const start = useRef(null)
  const beginSwipe = (event, id) => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest('button')) return
    start.current = { id, pointerId: event.pointerId, x: event.clientX }
    event.currentTarget.setPointerCapture(event.pointerId)
    setGesture({ id, x: 0, exiting: false })
  }
  const moveSwipe = event => {
    if (start.current?.pointerId === event.pointerId) setGesture({ id: start.current.id, x: event.clientX - start.current.x, exiting: false })
  }
  const endSwipe = event => {
    if (start.current?.pointerId !== event.pointerId) return
    const { id, x } = start.current
    const distance = event.clientX - x
    start.current = null
    if (Math.abs(distance) >= 88) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) dismiss(id)
      else setGesture({ id, x: distance > 0 ? 1000 : -1000, exiting: true })
    }
    else setGesture(null)
  }

  return <div className="toast-stack" role="region" aria-label="Notifications">
    {toasts.map(toast => <div className={`toast ${toast.tone || ''}${gesture?.id === toast.id ? gesture.exiting ? ' swipe-exit' : ' swiping' : ''}`.trim()} key={toast.id}
      style={gesture?.id === toast.id ? { '--swipe-x': `${gesture.x}px` } : undefined}
      onPointerDown={event => beginSwipe(event, toast.id)} onPointerMove={moveSwipe} onPointerUp={endSwipe}
      onPointerCancel={() => { start.current = null; setGesture(null) }}
      onTransitionEnd={event => {
        if (event.propertyName === 'transform' && gesture?.id === toast.id && gesture.exiting) {
          dismiss(toast.id)
          setGesture(null)
        }
      }} role="status" aria-atomic="true">
      {GLYPH[toast.tone] && <i aria-hidden="true">{GLYPH[toast.tone]}</i>}
      <div><strong>{toast.title}</strong><p>{toast.body}</p></div>
      <button className="plain" onClick={() => dismiss(toast.id)} aria-label="Dismiss notification">×</button>
    </div>)}
  </div>
}
