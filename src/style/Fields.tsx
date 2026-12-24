import type { CSSProperties, ReactNode } from 'react'

/** One line: what it is on the left, the control on the right. */
export function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="style-row">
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
