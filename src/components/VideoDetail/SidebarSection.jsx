import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { Collapsible, CollapsibleContent, CollapsibleIndicator, CollapsibleTrigger } from '@/components/motion/collapsible'

const read = (key, fallback) => {
  try { const value = localStorage.getItem(key); return value === null ? fallback : value === 'open' } catch { return fallback }
}

// A detail sidebar section that folds away. Which ones are open is remembered across tracks, so
// someone who never reads the log does not have to close it every time.
// Collapsible's own elements reset app CSS (see beui-bridge.css), so the header row and the body
// each sit in an .app-scope wrapper to keep the sidebar's styles.
export default function SidebarSection({ id, title, defaultOpen = true, meta, className = '', children }) {
  const key = `velocity-desk-section-${id}`
  const [open, setOpen] = useState(() => read(key, defaultOpen))
  const change = next => {
    setOpen(next)
    try { localStorage.setItem(key, next ? 'open' : 'closed') } catch { /* preferences are best effort */ }
  }
  return <section className={`detail-section sidebar-section ${className}`}>
    <Collapsible open={open} onOpenChange={change}>
      <header className="app-scope">
        <h3>
          <CollapsibleTrigger className="-mx-1 flex min-h-7 [font-size:inherit] [line-height:inherit] uppercase items-center gap-1.5 rounded-[2px] px-1 text-left outline-none hover:text-(--text-2) focus-visible:ring-1 focus-visible:ring-(--teal-line) pointer-coarse:min-h-11">
            {title}
            <CollapsibleIndicator className="ml-0 text-(--text-4) [&_svg]:size-3.5"><ChevronDown /></CollapsibleIndicator>
          </CollapsibleTrigger>
        </h3>
        {meta}
      </header>
      <CollapsibleContent>
        <div className="app-scope sidebar-section-body">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  </section>
}
