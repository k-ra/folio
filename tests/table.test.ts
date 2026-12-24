import { describe, expect, it } from 'vitest'
import whales from '../src/model/samples/right-whale-abundance.csv?raw'
import {
  buildChart,
  findRange,
  positions,
  readTable,
  specOf,
  suggest,
  ticks,
  toNumber,
} from '../src/data/table'

const file = (content: string) => readTable({ content })

describe('tables', () => {
  it('reads numbers the way people write them, and leaves words and blanks alone', () => {
    expect(['1,240', '$12.50', '38%', '-3', ' 7 '].map(toNumber)).toEqual([1240, 12.5, 38, -3, 7])
    expect(['', undefined, 'n/a', '12 May'].map(toNumber)).toEqual([null, null, null, null])
  })
  it('starts the whale file with the median over the years inside its own range', () => {
    const table = file(whales)
    const names = table.columns.map((c) => c.name)
    const first = suggest(table, 'f')!
    expect(names[first.spec.x]).toBe('Year')
    expect(first.spec.ys.map((y) => names[y])).toEqual(['Median'])
    expect(first.shape).toBe('line')
    const range = findRange(table)!
    expect([names[range.low], names[range.high]]).toEqual(['Lower95', 'Upper95'])
    const chart = buildChart(table, first.spec, first.shape)
    expect(chart.series![0].values).toHaveLength(table.rows.length)
    expect(chart.band!.low.every((v, i) => v! <= chart.series![0].values[i]!)).toBe(true)
  })
  it('compares named things as bars and keeps gaps as gaps', () => {
    const table = file('City,2023,2024\nLisbon,12,\nTaipei,30,41\nQuito,,9\nOslo,,')
    const first = suggest(table, 'f')!
    expect(first.shape).toBe('bar')
    const chart = buildChart(table, { file: 'f', x: 0, ys: [1, 2] }, 'line')
    expect(chart.labels).toEqual(['Lisbon', 'Taipei', 'Quito'])
    expect(chart.series!.map((s) => s.values)).toEqual([
      [12, 30, null],
      [null, 41, 9],
    ])
    expect(chart.points).toEqual([
      { label: 'Lisbon', value: 12 },
      { label: 'Taipei', value: 30 },
    ])
  })
  it('says so when there is nothing to draw', () => {
    expect(suggest(file('Name,Note\na,b\nc,d'), 'f')).toBeNull()
    expect(() => buildChart(file('A,B\nx,'), { file: 'f', x: 0, ys: [1] }, 'bar')).toThrow(/no numbers/)
  })
  it('keeps the real distance between years and dates only when they are in order', () => {
    expect(positions(['1990', '1995', '2000'])).toEqual([1990, 1995, 2000])
    expect(positions(['2024-01', '2024-03'])!.length).toBe(2)
    expect(positions(['1995', '1990'])).toBeNull()
    expect(positions(['Lisbon', 'Taipei'])).toBeNull()
  })
  it('finds the columns of a chart drawn before columns were remembered', () => {
    const table = file(whales)
    const spec = specOf(
      { kind: 'chart', points: [], chartStyle: 'line', caption: '', xLabel: 'Year', yLabel: 'Mean' },
      table,
      'f',
    )!
    expect([spec.x, ...spec.ys].map((i) => table.columns[i].name)).toEqual(['Year', 'Mean'])
    expect(
      specOf(
        { kind: 'chart', points: [], chartStyle: 'line', caption: '', xLabel: 'a', yLabel: 'b' },
        table,
        'f',
      ),
    ).toBeNull()
  })
  it('counts in round steps', () => {
    expect(ticks(0, 483)).toEqual([0, 200, 400, 600])
    expect(ticks(-3, 7)[0]).toBeLessThanOrEqual(-3)
    expect(ticks(0, 0.4).every((t) => String(t).length < 6)).toBe(true)
  })
})
