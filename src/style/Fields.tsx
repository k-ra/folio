import type { CSSProperties, ReactNode } from 'react'

/** One line: what it is on the left, the control on the right. */
export function Row({ name, tall, children }: { name: string; tall?: boolean; children: ReactNode }) {
  return (
    <div className={`style-row${tall ? ' is-tall' : ''}`}>
      <span>{name}</span>
      {children}
    </div>
  )
}

export function Slider({
  name,
  label = name,
  value,
  min,
  max,
  step = 1,
  show = String(value),
  change,
}: {
  name: string
  label?: string
  value: number
  min: number
  max: number
  step?: number
  show?: string
  change: (value: number) => void
}) {
  return (
    <Row name={name}>
      <input
        className="slider"
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--at': (value - min) / (max - min) } as CSSProperties}
        onChange={(e) => change(Number(e.currentTarget.value))}
      />
      <output>{show}</output>
    </Row>
  )
}

export function Pick({
  label,
  value,
  change,
  children,
}: {
  label: string
  value: string
  change: (value: string) => void
  children: ReactNode
}) {
  return (
    <span className="pick">
      <select aria-label={label} value={value} onChange={(e) => change(e.currentTarget.value)}>
        {children}
      </select>
    </span>
  )
}

/** A few strips, each showing what it does. The chosen one is cut from the page's own paper. */
export function Strips<T extends string>({
  label,
  value,
  options,
  choose,
}: {
  label: string
  value: T
  options: { id: T; name: string; look?: CSSProperties }[]
  choose: (id: T) => void
}) {
  return (
    <div className="strips" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => choose(o.id)}>
          <span style={o.look}>{o.name}</span>
        </button>
      ))}
    </div>
  )
}
