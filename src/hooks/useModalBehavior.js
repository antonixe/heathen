import { useEffect, useRef } from 'react'
import { hasEscapeLayer, hasOpenLayer } from '@/lib/layers'

export function useModalBehavior(dialogRef, onClose) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return undefined
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const focusables = () => [...dialog.querySelectorAll(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )].filter(element => element.getClientRects().length)
    ;(dialog.querySelector('[autofocus]') || focusables()[0] || dialog).focus()

    const onKeyDown = event => {
      const nestedNativeDialog = event.target?.closest?.('dialog[open]')
      if (nestedNativeDialog) return
      if (event.key === 'Escape') {
        // a beUI menu, select or tooltip open inside this surface closes first; the next Escape closes the surface
        if (hasEscapeLayer()) return
        event.preventDefault()
        event.stopPropagation()
        closeRef.current?.()
        return
      }
      if (event.key !== 'Tab') return
      // a beUI overlay opened from this surface (a modal, a menu) is portaled outside it and traps Tab itself
      if (hasOpenLayer()) return
      const elements = focusables()
      if (!elements.length) { event.preventDefault(); dialog.focus(); return }
      const first = elements[0], last = elements.at(-1)
      if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
        event.preventDefault(); last.focus()
      } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
        event.preventDefault(); first.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus()
    }
  }, [dialogRef])
}
