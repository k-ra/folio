import { useEffect, useLayoutEffect, useRef, useState } from 'react'

/** One hand for the whole studio: things leave quickly and settle slowly. */
export const SETTLE = 'cubic-bezier(.22,.8,.24,1)'
export const PANEL_MS = 380
export const stillness = () =>
  typeof window === 'undefined' ||
  typeof window.matchMedia !== 'function' ||
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Blocks glide to their new places when something is added, removed or resized.
 * Call the returned function just before the change. Ordinary typing never calls it.
 */
export function useGlide(selector: string) {
  const before = useRef<Map<string, number> | null>(null)
  useLayoutEffect(() => {
    const old = before.current
    if (!old) return
    before.current = null
    if (stillness()) return
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      if (typeof el.animate !== 'function') return
      const top = el.getBoundingClientRect().top
      const was = old.get(el.dataset.blockId || '')
      if (was === undefined)
        el.animate(
          [
            { opacity: 0, transform: 'translateY(10px)' },
            { opacity: 1, transform: 'none' },
          ],
          {
            duration: 420,
            easing: SETTLE,
          },
        )
      else if (Math.abs(was - top) > 1 && Math.abs(was - top) < window.innerHeight * 1.5)
        el.animate([{ transform: `translateY(${was - top}px)` }, { transform: 'none' }], {
          duration: 420,
          easing: SETTLE,
        })
    }
  })
  return () => {
    before.current = new Map(
      [...document.querySelectorAll<HTMLElement>(selector)].map((el) => [
        el.dataset.blockId || '',
        el.getBoundingClientRect().top,
      ]),
    )
  }
}

/** Numbers travel to their next value instead of jumping. A different count, or a new `room`
 *  to draw them in, simply appears: marks never trail behind their own frame. */
export function useGliding(target: number[], room = '', duration = 460): number[] {
  const [shown, setShown] = useState(target)
  const current = useRef(target)
  const drawn = useRef(room)
  const key = target.join()
  const moved = drawn.current !== room
  useEffect(() => {
    const from = current.current
    drawn.current = room
    if (from === target || from.join() === key) return
    if (
      moved ||
      from.length !== target.length ||
      stillness() ||
      typeof requestAnimationFrame !== 'function'
    ) {
      current.current = target
      setShown(target)
      return
    }
    let frame = 0
    let start = 0
    const step = (now: number) => {
      start ||= now
      const t = Math.min(1, (now - start) / duration)
      const e = 1 - (1 - t) ** 3
      current.current =
        t === 1
          ? target
          : target.map((v, i) => (Number.isNaN(v) || Number.isNaN(from[i]) ? v : from[i] + (v - from[i]) * e))
      setShown(current.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [key, room])
  return shown.length === target.length && !moved ? shown : target
}
