import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { Attachment, ChartOutput, ChartSpec, Style } from '../model/types'
import type { WriteCtl } from '../write/ctl'
import { FONTS } from '../model/constants'
import AIConnection from '../ai/AIConnection'
import AutoTextarea from '../ui/AutoTextarea'
import Chart, { StrokeKey } from '../magic/Chart'
import { currentRevision } from '../magic/state'
import {
  MAX_SERIES,
  buildChart,
  columnName,
  fileInUse,
  findRange,
  readTable,
  specOf,
  storyFiles,
  suggest,
  type Table,
} from './table'
import './data.css'

const SHAPES: { id: Style['chartStyle']; name: string; path: string; fill?: boolean }[] = [
  { id: 'line', name: 'Line', path: 'M2 13 7 7l4 3 7-8' },
  { id: 'bar', name: 'Bars', path: 'M4 14V8M8 14V3M12 14V6M16 14v-3' },
  { id: 'area', name: 'Area', path: 'M2 14V11L7 6l4 3 7-6v11Z', fill: true },
]
const VISIBLE_ROWS = 200

/** Files, the table inside them, and the simple charts Folio draws without AI. */
export default function DataPanel({ ctl }: { ctl: WriteCtl }) {
  const { story, V } = ctl
  const files = storyFiles(story)
  const [chosen, setChosen] = useState('')
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  // Selecting a chart on the page brings its file and columns here.
  const block = story.blocks.find((b) => b.id === ctl.sel)
  const chart = block?.type === 'magic' ? currentRevision(block)?.output : undefined
  const drawnFrom = block?.type === 'magic' ? block.attachments.find((a) => a.kind === 'data') : undefined
  const editing =
    chart?.kind === 'chart' && !chart.demo && drawnFrom ? { id: block!.id, chart, file: drawnFrom } : null
  useEffect(() => {
    if (editing)
      setChosen(
        files.find((f) => f.name === editing.file.name && f.content === editing.file.content)?.id || '',
      )
  }, [editing?.id])

  const file = files.find((f) => f.id === chosen) || files[files.length - 1]
  const take = async (work: Promise<Attachment[]> | (() => Attachment)) => {
    setError('')
    try {
      const added = typeof work === 'function' ? [work()] : await work
      if (added.length) {
        ctl.setSel(null)
        setChosen(added[added.length - 1].id)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not read that file.')
    }
  }
  return (
    <section
      className={`chat-panel data-panel${over ? ' is-over' : ''}`}
      aria-label="Data"
      style={{ background: V.bg, color: V.ink, fontFamily: FONTS[V.bodyFont] }}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        if (e.dataTransfer.files.length) void take(ctl.addFiles([...e.dataTransfer.files]))
      }}
      onPaste={(e) => {
        const text = e.clipboardData.getData('text/plain')
        if ((e.target as HTMLElement).closest('input, textarea') || !/[\t,].*\r?\n/.test(text)) return
        e.preventDefault()
        void take(() => ctl.addTable(text))
      }}
    >
      <header className="panel-header">
        <h2>DATA</h2>
        <span className="panel-header-actions">
          <button aria-label="Close data panel" onClick={ctl.closePanel}>
            ×
          </button>
        </span>
      </header>
      <input
        ref={input}
        type="file"
        accept=".csv,.tsv"
        multiple
        hidden
        aria-label="Add data files"
        onChange={(e) => {
          const picked = [...(e.currentTarget.files || [])]
          e.currentTarget.value = ''
          if (picked.length) void take(ctl.addFiles(picked))
        }}
      />
      {!files.length ? (
        <button className="data-empty" onClick={() => input.current?.click()}>
          <span aria-hidden="true">+</span>
          Drop, paste or choose a CSV
        </button>
      ) : (
        <div className="data-files" role="group" aria-label="Files">
          {files.map((f) => (
            <span key={f.id} className="data-file">
              <button
                aria-pressed={f === file}
                title={f.name}
                onClick={() => {
                  if (editing && f !== file) ctl.setSel(null)
                  setChosen(f.id)
                }}
              >
                {f.name}
              </button>
              {!fileInUse(story, f) && f === file && (
                <button
                  className="data-remove"
                  aria-label={`Remove ${f.name}`}
                  onClick={() => ctl.removeFile(f)}
                >
                  ×
                </button>
              )}
            </span>
          ))}
          <button
            className="data-add"
            aria-label="Add a file"
            title="Add a file"
            onClick={() => input.current?.click()}
          >
            +
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="data-error">
          {error}
        </p>
      )}
      {file && (
        <FileView
          key={file.id + (editing?.id || '')}
          ctl={ctl}
          file={file}
          editing={editing && editing.file.content === file.content ? editing : null}
        />
      )}
    </section>
  )
}

function FileView({
  ctl,
  file,
  editing,
}: {
  ctl: WriteCtl
  file: Attachment
  editing: { id: string; chart: ChartOutput } | null
}) {
  const { V } = ctl
  const parsed = useMemo((): { table: Table } | { problem: string } => {
    try {
      return { table: readTable(file) }
    } catch (cause) {
      return { problem: cause instanceof Error ? cause.message : 'Could not read this file.' }
    }
  }, [file])
  const table = 'table' in parsed ? parsed.table : null
  const first = useMemo(() => {
    if (!table) return null
    const own = editing && specOf(editing.chart, table, file.id)
    return own ? { spec: own, shape: editing!.chart.chartStyle } : suggest(table, file.id)
  }, [])
  const [spec, setSpec] = useState<ChartSpec | null>(first?.spec || null)
  const [shape, setShape] = useState(first?.shape || V.chartStyle)
  const [ask, setAsk] = useState('')
  // An edit by prompt can change the shape from outside this drawer.
  const outside = editing?.chart.chartStyle
  useEffect(() => {
    if (outside) setShape(outside)
  }, [outside])
  if (!table) return <p className="data-error">{(parsed as { problem: string }).problem}</p>

  const range = findRange(table)
  const ranged = spec?.low !== undefined
  let output: ChartOutput | null = null
  let problem = ''
  if (spec?.ys.length)
    try {
      output = buildChart(table, spec, shape, editing?.chart.caption ?? '')
    } catch (cause) {
      problem = (cause as Error).message
    }
  const change = (next: Partial<ChartSpec>, nextShape = shape) => {
    if (!spec) return
    const merged = { ...spec, ...next }
    setSpec(merged)
    setShape(nextShape)
    if (!editing || !merged.ys.length) return
    try {
      ctl.redrawChart(editing.id, file, buildChart(table, merged, nextShape, editing.chart.caption))
    } catch {
      /* The message under the controls explains it; the page keeps its last good chart. */
    }
  }
  const toggle = (index: number) => {
    if (!spec) return
    const ys = spec.ys.includes(index) ? spec.ys.filter((y) => y !== index) : [...spec.ys, index]
    change({ ys: ys.slice(-MAX_SERIES) })
  }
  const used = (index: number) =>
    spec && (spec.x === index || spec.ys.includes(index) || spec.low === index || spec.high === index)
  return (
    <div className="data-view">
      {spec && !editing && output && (
        <div className="data-preview">
          <Chart output={output} style={V} compact={false} />
        </div>
      )}
      {spec && (
        <div className="data-controls">
          <label className="data-across">
            <span>by</span>
            <select
              aria-label="Across"
              value={spec.x}
              onChange={(e) => change({ x: Number(e.currentTarget.value) })}
            >
              {table.columns.map((c) => (
                <option key={c.index} value={c.index}>
                  {columnName(table, c.index)}
                </option>
              ))}
            </select>
          </label>
          {range && (
            <button
              className="soft-pill"
              aria-pressed={ranged}
              title={`${columnName(table, range.low)} to ${columnName(table, range.high)}`}
              onClick={() => change(ranged ? { low: undefined, high: undefined } : range)}
            >
              Range
            </button>
          )}
          <Segmented
            label="Shape"
            value={shape}
            options={SHAPES.map((s) => ({
              id: s.id,
              name: s.name,
              face: (
                <svg width="20" height="16" viewBox="0 0 20 16" aria-hidden="true">
                  <path
                    d={s.path}
                    fill={s.fill ? 'currentColor' : 'none'}
                    fillOpacity=".2"
                    stroke="currentColor"
                    strokeWidth={s.id === 'bar' ? 2 : 1.2}
                    strokeLinejoin="round"
                  />
                </svg>
              ),
            }))}
            choose={(id) => change({}, id)}
          />
          {!editing && (
            <button
              className="ink-pill"
              disabled={!output}
              onClick={() => output && ctl.placeChart(file, output)}
            >
              Add to story
            </button>
          )}
        </div>
      )}
      {(problem || !spec) && (
        <p className="data-error">{problem || 'This file has no column of numbers to draw.'}</p>
      )}
      <div className="data-table" tabIndex={0} role="region" aria-label={`${file.name} table`}>
        <table>
          <thead>
            <tr>
              {table.columns.map((c) => {
                const order = spec?.ys.indexOf(c.index) ?? -1
                return (
                  <th key={c.index} scope="col" className={used(c.index) ? 'is-used' : undefined}>
                    {c.number && spec && c.index !== spec.x ? (
                      <button
                        className="soft-pill"
                        aria-pressed={order >= 0}
                        title={order >= 0 ? 'Take out of the chart' : 'Draw this column'}
                        onClick={() => toggle(c.index)}
                      >
                        {columnName(table, c.index)}
                        {order >= 0 && spec.ys.length > 1 && (
                          <StrokeKey index={order} bar={shape === 'bar'} />
                        )}
                      </button>
                    ) : (
                      columnName(table, c.index)
                    )}
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {table.rows.slice(0, VISIBLE_ROWS).map((row, i) => (
              <tr key={i}>
                {table.columns.map((c) => (
                  <td
                    key={c.index}
                    className={`${c.number ? 'is-number' : ''} ${used(c.index) ? 'is-used' : ''}`}
                  >
                    {row[c.index]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {table.rows.length > VISIBLE_ROWS && (
          <p className="data-more">
            {(table.rows.length - VISIBLE_ROWS).toLocaleString()} more rows, all in the chart
          </p>
        )}
      </div>
      {ctl.magic.connected ? (
        <form
          className="data-ask"
          onSubmit={(e) => {
            e.preventDefault()
            if (!ask.trim()) return
            ctl.askForChart(file, ask.trim())
            setAsk('')
          }}
        >
          <AutoTextarea
            aria-label="Describe a chart"
            placeholder="Or describe something of your own"
            value={ask}
            onChange={(e) => setAsk(e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                e.currentTarget.form?.requestSubmit()
              }
            }}
          />
          <button className="ink-pill" disabled={!ask.trim()}>
            Create
          </button>
        </form>
      ) : (
        <AIConnection invite="Connect AI to describe your own" />
      )}
    </div>
  )
}

/** A few choices on one track, with a single marker that slides to the chosen one. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  choose,
}: {
  label: string
  value: T
  options: { id: T; name: string; face?: React.ReactNode }[]
  choose: (id: T) => void
}) {
  const at = Math.max(
    0,
    options.findIndex((o) => o.id === value),
  )
  return (
    <div
      className="segmented"
      role="group"
      aria-label={label}
      style={{ '--count': options.length, '--at': at } as CSSProperties}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          aria-label={o.face ? o.name : undefined}
          title={o.face ? o.name : undefined}
          onClick={() => choose(o.id)}
        >
          {o.face || o.name}
        </button>
      ))}
    </div>
  )
}
