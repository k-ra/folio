import type { Attachment, ChartOutput, ChartSpec, Story, Style } from '../model/types'
import { parseRows } from '../magic/data'

export interface Column {
  name: string
  index: number
  /** Most of its filled cells are numbers. */
  number: boolean
}
export interface Table {
  columns: Column[]
  rows: string[][]
}
export const MAX_CHART_ROWS = 2000
export const MAX_SERIES = 4

/** "1,240", "$12.50" and "38%" are numbers to a reader, so they are numbers here. */
export function toNumber(cell: string | undefined): number | null {
  const plain = (cell ?? '')
    .trim()
    .replace(/^([-+]?)[$€£¥]\s*/, '$1')
    .replace(/\s*%$/, '')
    .replace(/,/g, '')
  if (!plain) return null
  const value = Number(plain)
  return Number.isFinite(value) ? value : null
}

const tables = new Map<string, Table>()
/** Parsed once per file: a file never changes after it is added. */
export function readTable(file: Pick<Attachment, 'content'>): Table {
  const known = tables.get(file.content)
  if (known) return known
  const [headers, ...rows] = parseRows(file.content)
  const width = Math.max(headers.length, ...rows.map((r) => r.length))
  const columns = Array.from({ length: width }, (_, index): Column => {
    const filled = rows.map((r) => (r[index] || '').trim()).filter(Boolean)
    const numbers = filled.filter((v) => toNumber(v) !== null).length
    return {
      name: headers[index]?.trim() || '',
      index,
      number: numbers > 0 && numbers >= filled.length * 0.8,
    }
  })
  const table = { columns, rows }
  if (tables.size > 24) tables.clear()
  tables.set(file.content, table)
  return table
}

const rowNumber = (c: Column) => !c.name || /^(unnamed(\W.*)?|index|id|row)$/i.test(c.name)
const timeLike = (c: Column) => /^(year|date|month|day|week|quarter|time|period|decade)s?$/i.test(c.name)
const LOW = /^(low|lower|min|minimum|lcl)|(^|[\W_])(low|lower|min|lcl|lo)([\W_]?\d+)?$|^q0?2?\.?5$/i
const HIGH = /^(high|higher|upper|max|maximum|ucl)|(^|[\W_])(high|upper|max|ucl|hi)([\W_]?\d+)?$|^q97?\.?5$/i

/** A lower and an upper column describe a range, not two more lines. */
export function findRange(table: Table): { low: number; high: number } | null {
  const numbers = table.columns.filter((c) => c.number)
  const low = numbers.find((c) => LOW.test(c.name))
  const high = numbers.find((c) => HIGH.test(c.name) && c !== low)
  return low && high ? { low: low.index, high: high.index } : null
}

/** A sensible first chart. Every part of it can be changed. */
export function suggest(table: Table, file: string): { spec: ChartSpec; shape: Style['chartStyle'] } | null {
  const usable = table.columns.filter((c) => !rowNumber(c))
  const x =
    usable.find(timeLike) || usable.find((c) => !c.number) || usable.find((c) => c.number) || table.columns[0]
  const range = findRange(table)
  const measures = table.columns.filter(
    (c) =>
      c.number &&
      c !== x &&
      !rowNumber(c) &&
      !timeLike(c) &&
      c.index !== range?.low &&
      c.index !== range?.high,
  )
  const y =
    measures.find((c) => /median|mean|average|total|count|value|estimate/i.test(c.name)) ||
    measures[0] ||
    table.columns.find((c) => c.number && c !== x) ||
    table.columns.find((c) => c.number)
  if (!x || !y) return null
  const steps = positions(table.rows.map((r) => r[x.index] || ''))
  return {
    spec: { file, x: x.index, ys: [y.index], ...(range || {}) },
    shape: steps || table.rows.length > 24 || timeLike(x) ? 'line' : 'bar',
  }
}

/** Evenly spaced names stay evenly spaced; years and dates keep their real distances. */
export function positions(labels: string[]): number[] | null {
  if (labels.length < 2) return null
  const values = labels.map((label) => {
    const text = label.trim()
    if (/^\d{4}-\d{2}(-\d{2})?([T ].*)?$/.test(text)) return Date.parse(text)
    return /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN
  })
  return values.every((v, i) => Number.isFinite(v) && (!i || v > values[i - 1])) ? values : null
}

export const columnName = (table: Table, index: number) => table.columns[index]?.name || `Column ${index + 1}`

/** Exact values and gaps from the file. Nothing is filled in, averaged or rounded. */
export function buildChart(
  table: Table,
  spec: ChartSpec,
  shape: Style['chartStyle'],
  caption = '',
): ChartOutput {
  if (!spec.ys.length) throw new Error('Choose a column to draw.')
  const wanted = [
    ...spec.ys,
    ...(spec.low !== undefined && spec.high !== undefined ? [spec.low, spec.high] : []),
  ]
  const rows = table.rows.filter((r) => wanted.some((i) => toNumber(r[i]) !== null))
  if (!rows.length) throw new Error('That column has no numbers to draw.')
  if (rows.length > MAX_CHART_ROWS)
    throw new Error(`A chart holds up to ${MAX_CHART_ROWS.toLocaleString()} rows. This file has more.`)
  const labels = rows.map((r, i) => r[spec.x]?.trim() || String(i + 1))
  const values = (index: number) => rows.map((r) => toNumber(r[index]))
  const series = spec.ys.map((y) => ({ label: columnName(table, y), values: values(y) }))
  const yLabel = series[0].label
  return {
    kind: 'chart',
    points: labels.flatMap((label, i) =>
      series[0].values[i] === null ? [] : [{ label, value: series[0].values[i]! }],
    ),
    chartStyle: shape,
    caption,
    xLabel: columnName(table, spec.x),
    yLabel,
    labels,
    series,
    ...(spec.low !== undefined && spec.high !== undefined
      ? {
          band: {
            label: `${columnName(table, spec.low)} to ${columnName(table, spec.high)}`,
            low: values(spec.low),
            high: values(spec.high),
          },
        }
      : {}),
    spec,
  }
}

/** Charts drawn before the Data drawer existed name their columns but not their positions. */
export function specOf(output: ChartOutput, table: Table, file: string): ChartSpec | null {
  if (output.spec) return { ...output.spec, file }
  const y = table.columns.find((c) => c.name === output.yLabel && c.number)
  const x = table.columns.find((c) => c.name === output.xLabel)
  return y ? { file, x: x?.index ?? suggest(table, file)?.spec.x ?? 0, ys: [y.index] } : null
}

const same = (a: Attachment, b: Attachment) => a.id === b.id || (a.name === b.name && a.content === b.content)
/** Every data file the story holds, whether or not it has been drawn yet. */
export function storyFiles(story: Story): Attachment[] {
  const all = [
    ...(story.datasets || []),
    ...story.blocks.flatMap((b) =>
      b.type === 'magic' ? b.attachments.filter((a) => a.kind === 'data') : [],
    ),
  ]
  return all.filter((file, i) => all.findIndex((other) => same(other, file)) === i)
}
export const fileInUse = (story: Story, file: Attachment) =>
  story.blocks.some(
    (b) => b.type === 'magic' && b.attachments.some((a) => a.kind === 'data' && same(a, file)),
  )

/** Round steps a reader can count in: 0, 100, 200 rather than 0, 241.5, 483. */
export function ticks(min: number, max: number, about = 4): number[] {
  if (min === max) return [min]
  const rough = (max - min) / about
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].find((n) => n * power >= rough)! * power
  const first = Math.floor(min / step + 1e-9)
  const last = Math.ceil(max / step - 1e-9)
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)))
}
export const readable = (value: number) =>
  Math.abs(value) >= 1e6
    ? Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(value)
    : value.toLocaleString('en', { maximumFractionDigits: Math.abs(value) < 1 ? 4 : 2 })
