import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useDismiss } from './useDismiss'
import './menu.css'

export function Dots() {
  return (
    <svg width="16" height="4" viewBox="0 0 16 4" fill="currentColor" aria-hidden="true">
      <circle cx="2" cy="2" r="1.4" />
      <circle cx="8" cy="2" r="1.4" />
      <circle cx="14" cy="2" r="1.4" />
    </svg>
  )
}

/** The three dots beside a block, and the small sheet they open. */
export default function Menu({
  label,
  className = '',
  children,
}: {
  label: string
  className?: string
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const id = useId()
  const close = () => {
    // Focus goes back to the dots only when it was inside; a press elsewhere keeps its own.
    if (root.current?.contains(document.activeElement)) trigger.current?.focus()
    setOpen(false)
  }
  useDismiss(open, root, close)
  useEffect(() => {
    if (!open) return
    // A press inside a sandboxed visual never reaches this document. Its frame taking focus does.
    let timer: ReturnType<typeof setTimeout>
    const left = () => {
      timer = setTimeout(() => {
        if (document.activeElement?.tagName === 'IFRAME') setOpen(false)
      }, 0)
    }
    window.addEventListener('blur', left)
    return () => {
      window.removeEventListener('blur', left)
      clearTimeout(timer)
    }
  }, [open])
  return (
    <div className={`menu ${className}`} ref={root}>
      <button
        ref={trigger}
        type="button"
        className="menu-dots"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Dots />
      </button>
      {open && (
        <div className="menu-sheet" id={id} role="group" aria-label={`${label} choices`}>
          {children(close)}
        </div>
      )}
    </div>
  )
}

const ICONS = {
  data: 'M3 3.5h10v9H3zM3 6.5h10M7 6.5v6',
  cutout:
    'M3 5.5V3h2.5M10.5 3H13v2.5M13 10.5V13h-2.5M5.5 13H3v-2.5M8 10.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z',
  again: 'M12.8 8a4.8 4.8 0 1 1-1.5-3.5M12.9 2.4v2.8h-2.8',
  fit: 'M6 3v3H3M10 3v3h3M6 13v-3H3M10 13v-3h3',
  words: 'M3 4.5h10M3 8h10M3 11.5h6',
  note: 'M3.5 3h9v7L9.5 13h-6zM12.5 10h-3v3',
}

export function MenuRow({
  icon,
  children,
  ...button
}: { icon: keyof typeof ICONS; children: ReactNode } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className="menu-row" {...button}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.1"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={ICONS[icon]} />
      </svg>
      {children}
    </button>
  )
}

/** A row that opens to words kept for reference. */
export function MenuWords({ icon, name, words }: { icon: 'words' | 'note'; name: string; words: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <MenuRow icon={icon} aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {name}
      </MenuRow>
      {open && <p className="menu-words">{words}</p>}
    </>
  )
}
