import { useEffect } from 'react'

export function useKeyboard(handlers) {
  useEffect(() => {
    const listener = event => {
      if (event.defaultPrevented) return
      const tag = event.target?.tagName || ''
      const editing = /INPUT|TEXTAREA|SELECT/.test(tag) || event.target?.isContentEditable
      if ((event.metaKey || event.ctrlKey) && keyIs(event, 'k')) {
        event.preventDefault()
        handlers.command?.()
        return
      }
      // Do not let dashboard shortcuts fire through a modal surface.
      const key = event.key.toLowerCase()
      const modal = document.querySelector('[aria-modal="true"], dialog[open]')
      if (modal) {
        if (key === 'escape' && handlers.escape) { event.preventDefault(); handlers.escape() }
        return
      }
      if (editing) return
      if (handlers[key]) { event.preventDefault(); handlers[key]() }
      if (/^[1-9]$/.test(key)) document.querySelector(`[data-tile-index="${Number(key) - 1}"]`)?.focus()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [handlers])
}

const keyIs = (event, key) => event.key.toLowerCase() === key
