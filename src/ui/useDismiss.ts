import { useEffect, useRef, type RefObject } from 'react'

/** Close a small popover the way people expect: Escape, or a press anywhere outside it. */
export function useDismiss(open: boolean, inside: RefObject<HTMLElement>, close: () => void) {
  const latest = useRef(close)
  latest.current = close
  useEffect(() => {
    if (!open) return
    const press = (e: PointerEvent) => {
      if (!inside.current?.contains(e.target as Node)) latest.current()
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) latest.current()
    }
    document.addEventListener('pointerdown', press)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', press)
      document.removeEventListener('keydown', key)
    }
  }, [open, inside])
}
