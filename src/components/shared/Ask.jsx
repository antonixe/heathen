import { useEffect, useId, useRef } from 'react'
import { CenterMorphModal, CenterMorphModalContent } from '@/components/motion/center-morph-modal'
import { Input } from '@/components/motion/input'

// Replaces confirm()/prompt() on beUI's Center Morph Modal: focus trap, scroll lock, Escape and
// backdrop dismissal come from it. Keep it mounted and drive `open`, so it can fold away on close.
// onDone receives null when dismissed, true when confirmed, or the trimmed string when `input` is set.
// Escape and a backdrop press only ever cancel, which is the safe answer even for a destructive
// confirm, so the dialog stays dismissible.
export default function Ask({ open, title, body, confirmLabel = 'Confirm', danger, input, onDone }) {
  // the caller usually clears what the copy is built from as it closes; keep showing the last
  // text while the panel folds away
  const shown = useRef({ title, body, confirmLabel, danger, input })
  if (open) shown.current = { title, body, confirmLabel, danger, input }
  const copy = shown.current

  const settled = useRef(false)
  useEffect(() => { if (open) settled.current = false }, [open])
  const finish = value => {
    if (settled.current) return
    settled.current = true
    onDone(value)
  }

  return <CenterMorphModal open={open} onOpenChange={next => { if (!next) finish(null) }}>
    <CenterMorphModalContent ariaLabel={copy.title || 'Confirm'} showCloseButton={false} className="max-w-[400px]">
      <AskBody {...copy} onFinish={finish} />
    </CenterMorphModalContent>
  </CenterMorphModal>
}

function AskBody({ title, body, confirmLabel, danger, input, onFinish }) {
  const titleId = useId(), bodyId = useId()
  const wantsInput = input !== undefined
  const field = useRef(null)
  return <form className="ask app-scope" aria-labelledby={titleId} aria-describedby={body ? bodyId : undefined}
    onSubmit={event => { event.preventDefault(); onFinish(wantsInput ? (field.current?.value ?? '').trim() : true) }}>
    <h2 id={titleId}>{title}</h2>
    {body && <p className="help" id={bodyId}>{body}</p>}
    {wantsInput && <Input ref={field} defaultValue={input} aria-labelledby={titleId} className="mb-4" />}
    <menu>
      <button type="button" onClick={() => onFinish(null)}>Cancel</button>
      <button className={danger ? 'danger-button' : 'primary'}>{confirmLabel}</button>
    </menu>
  </form>
}
