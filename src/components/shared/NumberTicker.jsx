import { useEffect, useMemo, useRef, useState } from 'react'

const DIGITS = Array.from({ length: 10 }, (_, digit) => digit)
const DURATION = 900
const STAGGER = 40

export default function NumberTicker({ value }) {
  const containerRef = useRef(null)
  const [armed, setArmed] = useState(false)
  const [entered, setEntered] = useState(false)
  const text = Number(value ?? 0).toLocaleString()
  const glyphs = useMemo(() => {
    const chars = text.split('')
    return chars.map((char, index) => ({ char, id: `place-${chars.length - 1 - index}` }))
  }, [text])

  useEffect(() => {
    const node = containerRef.current
    if (!node) return undefined

    const reveal = () => {
      setArmed(true)
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setEntered(true)
    }
    if (!('IntersectionObserver' in window)) {
      reveal()
      return undefined
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return
      reveal()
      observer.disconnect()
    }, { threshold: 0.6 })
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!armed || entered) return undefined
    const timer = window.setTimeout(() => setEntered(true), DURATION + glyphs.length * STAGGER)
    return () => window.clearTimeout(timer)
  }, [armed, entered, glyphs.length])

  return <span ref={containerRef} className={`number-ticker${armed ? ' is-armed' : ''}`}>
    <span className="number-ticker-sr-only">{text}</span>
    <span className="number-ticker-glyphs" aria-hidden="true">
      {glyphs.map(({ char, id }, index) => {
        if (!/\d/.test(char)) return <span className="number-ticker-separator" key={id}>{char}</span>
        const digit = Number(char)
        const shownDigit = armed ? digit : 0
        return <span className="number-ticker-slot" key={id}>
          <span className="number-ticker-placeholder">{shownDigit}</span>
          <span className="number-ticker-column" style={{
            transform: `translateY(${-shownDigit * 1.1}em)`,
            '--ticker-delay': `${entered ? 0 : index * STAGGER}ms`,
          }}>
            {DIGITS.map(number => <span key={number}>{number}</span>)}
          </span>
        </span>
      })}
    </span>
  </span>
}
