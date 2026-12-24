import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { ChartOutput, Style } from '../model/types'
import { FONTS } from '../model/constants'
import { positions, readable, ticks } from '../data/table'
import { useGliding } from '../ui/motion'

/** Ink only: series are told apart by their stroke, never by a color the page did not choose. */
export const STROKES = [undefined, '7 5', '1.5 5', '12 4 2 4']
export const FILLS = [1, 0.5, 0.24, 0.1]

export function StrokeKey({ index, bar = false }: { index: number; bar?: boolean }) {
  return (
    <svg className="stroke-key" width="22" height="8" viewBox="0 0 22 8" aria-hidden="true">
      {bar ? (
        <rect
          x="7"
          y="0.5"
          width="7"
          height="7"
          fill="currentColor"
          fillOpacity={FILLS[index]}
          stroke="currentColor"
        />
      ) : (
        <path
          d="M1 4H21"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeDasharray={STROKES[index]}
        />
      )}
    </svg>
  )
}

export default function Chart({
  output,
  style,
  compact,
  height,
}: {
  output: ChartOutput
  style: Style
  compact: boolean
  /** The whole chart, heading included, when the writer chose one. */
  height?: number
}) {
  const [active, setActive] = useState<number | null>(null)
  const uid = useId()
  // In a narrow place the drawing narrows, not its type: labels stay readable on a phone.
  const frame = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(560)
  useLayoutEffect(() => {
    const el = frame.current
    if (!el || compact || typeof ResizeObserver === 'undefined') return
    const measure = () => {
      const width = el.clientWidth
      if (width) setRoom(Math.max(260, Math.min(2000, Math.round(width))))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [compact])
  const labels = output.labels || output.points.map((p) => p.label)
  const series = output.series || [{ label: output.yLabel, values: output.points.map((p) => p.value) }]
  const band = output.band
  const bars = output.chartStyle === 'bar'
  const n = labels.length
  const w = compact ? 560 : room,
    h = compact
      ? 150
      : height
        ? Math.max(90, Math.round(height - 26))
        : Math.round(Math.min(620, 120 + w * 0.286)),
    left = compact ? 4 : 44,
    bottom = h - 32,
    top = 22
  const all = [0, ...series.flatMap((s) => s.values), ...(band ? [...band.low, ...band.high] : [])].filter(
    (v): v is number => v !== null,
  )
  let min = 0,
    max = 0
  for (const v of all) {
    if (v < min) min = v
    if (v > max) max = v
  }
  const steps = compact ? [] : ticks(min, max || (min < 0 ? 0 : 1))
  if (steps.length) {
    min = steps[0]
    max = steps[steps.length - 1]
  }
  const range = max - min || 1,
    span = w - left - 20,
    half = span / n / 2
  const y = (value: number) => bottom - ((value - min) / range) * (bottom - top)
  // Years and dates keep their real distances. Bars and names share the width evenly.
  const real = bars ? null : positions(labels)
  const place = (i: number) =>
    real
      ? left + half + ((real[i] - real[0]) / (real[n - 1] - real[0])) * (span - half * 2)
      : left + (i + 0.5) * (span / n)
  const flat = useGliding(
    [
      ...labels.map((_, i) => place(i)),
      y(0),
      ...[...series.map((s) => s.values), ...(band ? [band.low, band.high] : [])].flatMap((values) =>
        values.map((v) => (v === null ? NaN : y(v))),
      ),
    ],
    `${w} ${h}`,
  )
  const xs = flat.slice(0, n),
    zero = flat[n]
  const ys = (k: number) => flat.slice(n + 1 + k * n, n + 1 + (k + 1) * n)
  // Hit areas meet halfway between neighbours, so the nearest value always answers.
  const edges = Array.from({ length: n + 1 }, (_, i) =>
    i === 0 ? left : i === n ? w - 20 : (place(i - 1) + place(i)) / 2,
  )
  const line = (values: number[]) =>
    values
      .map((v, i) => (Number.isNaN(v) ? '' : `${i && !Number.isNaN(values[i - 1]) ? 'L' : 'M'}${xs[i]},${v}`))
      .filter(Boolean)
      .join(' ')
  /** Fill between two edges, broken wherever either is missing. */
  const between = (a: number[], b: number[]) => {
    const runs: number[][] = []
    a.forEach((v, i) => {
      if (Number.isNaN(v) || Number.isNaN(b[i])) return
      const last = runs[runs.length - 1]
      if (last && last[last.length - 1] === i - 1) last.push(i)
      else runs.push([i])
    })
    return runs
      .map(
        (run) =>
          `M${run.map((i) => `${xs[i]},${a[i]}`).join('L')}L${[...run]
            .reverse()
            .map((i) => `${xs[i]},${b[i]}`)
            .join('L')}Z`,
      )
      .join('')
  }
  const said = (i: number) => {
    const values = series
      .map((s) => (s.values[i] === null ? null : (series.length > 1 ? s.label + ' ' : '') + s.values[i]))
      .filter((v) => v !== null)
    const low = band?.low[i],
      high = band?.high[i]
    return values.join(', ') + (low != null && high != null ? ` (${low} to ${high})` : '') || 'no value'
  }
  const every = Math.max(1, Math.ceil(n / Math.max(3, Math.round(span / 82))))
  const dots = n <= 60
  const slot = Math.min(26 * series.length, (span / n) * 0.66)
  const move = (e: KeyboardEvent<SVGGElement>, i: number) => {
    const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1
    if (to < 0 || to >= n) return
    e.preventDefault()
    e.currentTarget.parentElement?.querySelector<SVGGElement>(`[data-point="${to}"]`)?.focus()
  }
  return (
    <div ref={frame} className="artifact-chart" style={{ fontFamily: FONTS[style.bodyFont] }}>
      {!compact && (
        <div className="chart-heading">
          <span className="chart-names">
            {series.map((s, k) => (
              <span key={k}>
                {series.length > 1 && <StrokeKey index={k} bar={bars} />}
                {s.label}
              </span>
            ))}
            {band && (
              <span>
                <i className="band-key" aria-hidden="true" />
                {band.label}
              </span>
            )}
          </span>
          <span className="chart-readout" aria-live="polite">
            {active === null || active >= n ? '\u00a0' : `${labels[active]} · ${said(active)}`}
          </span>
        </div>
      )}
      <svg
        viewBox={`0 0 ${w} ${h}`}
        role={compact ? 'img' : 'group'}
        aria-labelledby={uid}
        style={{ color: style.ink }}
        onMouseLeave={() => setActive(null)}
      >
        <title id={uid}>{output.caption || `${output.yLabel} by ${output.xLabel}`}</title>
        {steps.map((v) => (
          <g key={v}>
            <line
              x1={left}
              x2={w - 20}
              y1={y(v)}
              y2={y(v)}
              stroke="currentColor"
              strokeWidth=".5"
              opacity=".12"
            />
            <text x={left - 10} y={y(v) + 4} textAnchor="end" fontSize="10" fill="currentColor" opacity=".6">
              {readable(v)}
            </text>
          </g>
        ))}
        <line x1={left} x2={w - 20} y1={zero} y2={zero} stroke="currentColor" strokeWidth=".5" opacity=".3" />
        {band && !bars && (
          <path
            className="chart-wash"
            d={between(ys(series.length), ys(series.length + 1))}
            fill="currentColor"
            opacity=".2"
          />
        )}
        {!compact && active !== null && active < n && !bars && (
          <line
            x1={xs[active]}
            x2={xs[active]}
            y1={top - 6}
            y2={bottom}
            stroke="currentColor"
            strokeWidth=".5"
            opacity=".35"
          />
        )}
        {!bars &&
          series.map((s, k) => (
            <g key={s.label + k}>
              {output.chartStyle === 'area' && (
                <path
                  className="chart-wash"
                  d={between(
                    ys(k),
                    ys(k).map(() => zero),
                  )}
                  fill="currentColor"
                  opacity=".1"
                />
              )}
              <path
                className={STROKES[k] ? 'chart-wash' : 'chart-line'}
                pathLength={STROKES[k] ? undefined : 1}
                d={line(ys(k))}
                fill="none"
                stroke="currentColor"
                strokeWidth={style.strokeWidth}
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray={STROKES[k]}
              />
            </g>
          ))}
        <g>
          {labels.map((label, i) => (
            <g
              key={i}
              data-point={i}
              tabIndex={compact ? undefined : i === (active ?? 0) ? 0 : -1}
              role="img"
              aria-label={`${label}: ${said(i)}`}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              onMouseEnter={() => setActive(i)}
              onKeyDown={(e) => move(e, i)}
            >
              {bars &&
                series.map((_, k) => {
                  const v = ys(k)[i]
                  if (Number.isNaN(v)) return null
                  const each = slot / series.length
                  return (
                    <rect
                      key={k}
                      className="chart-bar"
                      style={{ transformOrigin: `0 ${zero}px`, animationDelay: `${Math.min(i * 18, 360)}ms` }}
                      x={xs[i] - slot / 2 + k * each + 0.75}
                      y={Math.min(zero, v)}
                      width={Math.max(1, each - 1.5)}
                      height={Math.max(0.7, Math.abs(zero - v))}
                      fill="currentColor"
                      fillOpacity={active === i ? 1 : series.length > 1 ? FILLS[k] : 0.12}
                      stroke="currentColor"
                      strokeWidth={style.strokeWidth}
                    />
                  )
                })}
              {bars && band && band.low[i] !== null && band.high[i] !== null && (
                <path
                  d={`M${xs[i]} ${ys(series.length)[i]}V${ys(series.length + 1)[i]}`}
                  stroke="currentColor"
                  strokeWidth="1"
                />
              )}
              {!bars &&
                (dots || active === i) &&
                series.map((_, k) =>
                  Number.isNaN(ys(k)[i]) ? null : (
                    <circle
                      key={k}
                      className="chart-dot"
                      cx={xs[i]}
                      cy={ys(k)[i]}
                      r={active === i ? 4 : 2}
                      fill={style.bg}
                      stroke="currentColor"
                      strokeWidth={style.strokeWidth}
                    />
                  ),
                )}
              <rect
                x={edges[i]}
                y={top}
                width={Math.max(0, edges[i + 1] - edges[i])}
                height={bottom - top}
                fill="transparent"
              />
              {i % every === 0 && (
                <text x={xs[i]} y={h - 10} textAnchor="middle" fontSize="10" fill="currentColor" opacity=".6">
                  {label.length > 12 ? label.slice(0, 10) + '…' : label}
                </text>
              )}
            </g>
          ))}
        </g>
      </svg>
    </div>
  )
}
