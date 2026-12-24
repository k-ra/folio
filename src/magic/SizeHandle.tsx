import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import type { BlockSize } from '../model/types'
import { COLUMN, cleanSize, measure } from './size'

/** One corner for both directions. A direction the writer never drags stays automatic. */
export default function SizeHandle({
  id,
  size,
  image,
  fullBleed,
  preview,
  commit,
}: {
  id: string
  size?: BlockSize
  /** Images keep their proportions, so only the width is chosen. */
  image: boolean
  fullBleed: boolean
  preview: (size: BlockSize | null) => void
  commit: (size?: BlockSize) => void
}) {
  const drag = useRef<{
    x: number
    y: number
    wide: boolean
    tall: boolean
    from: ReturnType<typeof measure>
  } | null>(null)
  const latest = useRef<BlockSize | null>(null)
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    d.wide ||= !fullBleed && Math.abs(dx) > 5
    d.tall ||= !image && Math.abs(dy) > 5
    if (!d.wide && !d.tall) return
    const next: BlockSize = { ...size }
    if (d.wide) {
      // It grows from its centre, so the corner stays under the pointer.
      const width = Math.min(d.from.room, d.from.width + dx * 2)
      if (Math.abs(width - COLUMN) < 10) delete next.width
      else next.width = width
    }
    if (d.tall) next.height = d.from.height + dy
    latest.current = cleanSize(next) || {}
    preview(latest.current)
  }
  const end = (keep: boolean) => {
    if (!drag.current) return
    drag.current = null
    if (keep && latest.current) commit(cleanSize(latest.current))
    latest.current = null
    preview(null)
  }
  const key = (e: KeyboardEvent) => {
    if (e.key === 'Backspace' || e.key === 'Delete') {
      e.preventDefault()
      return commit(undefined)
    }
    const step = e.shiftKey ? 64 : 16
    const wide = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0
    const tall = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0
    if (!wide && !tall) return
    e.preventDefault()
    const now = measure(id)
    if (wide && !fullBleed)
      commit(cleanSize({ ...size, width: Math.min(now.room, (size?.width || now.width) + wide) }))
    if (tall && !image) commit(cleanSize({ ...size, height: (size?.height || now.height) + tall }))
  }
  return (
    <button
      type="button"
      className="size-handle"
      aria-label="Resize"
      aria-description="Arrow keys change the size. Delete returns to automatic size."
      title="Drag to resize. Double click for automatic size."
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={() => commit(undefined)}
      onPointerDown={(e) => {
        if (e.button) return
        e.stopPropagation()
        e.currentTarget.setPointerCapture?.(e.pointerId)
        drag.current = { x: e.clientX, y: e.clientY, wide: false, tall: false, from: measure(id) }
      }}
      onPointerMove={move}
      onPointerUp={() => end(true)}
      onPointerCancel={() => end(false)}
      onKeyDown={key}
    />
  )
}
