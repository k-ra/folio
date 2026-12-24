import { describe, expect, it } from 'vitest'
import { applySize, readSize } from '../src/magic/size'

const now = { width: 560, height: 300, room: 1200 }
const ask = (text: string, block = {}, kind: 'html' | 'image' | 'chart' = 'html') => {
  const read = readSize(text)
  return read && !read.rest ? applySize(block, read.asks, now, kind) : null
}

describe('asking for a size in words', () => {
  it('understands the ordinary ways to say it', () => {
    expect(ask('Make it wider')).toEqual({ size: { width: 700 }, layout: 'column' })
    expect(ask('can you make the chart a bit taller please?')?.size).toEqual({ height: 336 })
    expect(ask('half the height')?.size).toEqual({ height: 150 })
    expect(ask('twice as wide')?.size).toEqual({ width: 1120 })
    expect(ask('50% smaller')?.size).toEqual({ width: 280, height: 150 })
    expect(ask('make this 400px tall')?.size).toEqual({ height: 400 })
    expect(ask('set the width to 480')?.size).toEqual({ width: 480 })
    expect(ask('800 by 450')?.size).toEqual({ width: 800, height: 450 })
    expect(ask('wider and shorter')?.size).toEqual({ width: 700, height: 240 })
    expect(ask('full width')).toEqual({ size: undefined, layout: 'full-bleed' })
    expect(ask('automatic size', { size: { height: 90 } })?.size).toBeUndefined()
  })
  it('stops at the edge of the page and keeps the side nobody mentioned', () => {
    expect(ask('make it three times', {})).toBeNull()
    expect(ask('triple the width', { size: { height: 200 } })?.size).toEqual({ width: 1200, height: 200 })
    expect(ask('narrower', { layout: 'full-bleed' })?.layout).toBe('column')
  })
  it('keeps the proportions of an image', () => {
    expect(ask('half the height', {}, 'image')?.size).toEqual({ width: 280 })
    expect(ask('smaller', {}, 'image')?.size).toEqual({ width: 448 })
  })
  it('leaves anything about the drawing itself to AI', () => {
    for (const text of [
      'make the bars wider',
      'make the text bigger',
      'thinner lines',
      'Plot the median by year',
      'use bars',
      'caption: taller, wider',
      'show 1990 to 2024',
      '',
    ])
      expect(readSize(text), text).toBeNull()
    expect(readSize('make it wider and add a legend')).toEqual({
      asks: [{ width: { times: 1.25 } }],
      rest: true,
    })
  })
})
