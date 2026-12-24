import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import whales from '../src/model/samples/right-whale-abundance.csv?raw'
import App from '../src/App'
import { DEF_STYLE } from '../src/model/constants'
import { loadWorkspace, saveWorkspace } from '../src/model/storage'
import type { MagicBlock, Story } from '../src/model/types'
import { dateOf } from '../src/model/util'
import { exportHtml, publication } from '../src/portable/export'
import { backup, readBackup } from '../src/portable/backup'
import { PRESETS } from '../src/style/presets'

vi.mock('../src/model/storage', () => ({ loadWorkspace: vi.fn(), saveWorkspace: vi.fn() }))

const revision = (id: string, output: MagicBlock['revisions'][number]['output'], instruction = '') => ({
  id,
  instruction,
  output,
  style: { ...DEF_STYLE },
  sourceNames: ['whales.csv'],
})
/** Exactly the shape Folio saved before the Data drawer: no datasets, series, labels, band or spec. */
const older = (): Story => ({
  id: 'older',
  title: 'Saved before',
  date: 'TODAY',
  thumb: 'lines',
  style: { ...DEF_STYLE, bg: '#eef0e6' },
  blocks: [
    { id: 'p1', type: 'text', text: 'First paragraph.' },
    {
      id: 'chart',
      type: 'magic',
      mode: 'data',
      prompt: 'median by year',
      status: 'done',
      attachments: [{ id: 'csv', name: 'whales.csv', kind: 'data', content: whales }],
      revision: 1,
      revisions: [
        revision('r1', {
          kind: 'chart',
          points: [
            { label: '1990', value: 271 },
            { label: '1991', value: 282 },
          ],
          chartStyle: 'line',
          caption: 'An older chart',
          xLabel: 'Year',
          yLabel: 'Median',
        }),
        revision(
          'r2',
          {
            kind: 'chart',
            points: [
              { label: '1990', value: 271 },
              { label: '1991', value: 282 },
            ],
            chartStyle: 'bar',
            caption: 'An older chart, as bars',
            xLabel: 'Year',
            yLabel: 'Median',
          },
          'as bars',
        ),
      ],
    },
    {
      id: 'draft',
      type: 'magic',
      mode: 'graphics',
      prompt: 'A half written idea',
      status: 'prompt',
      attachments: [],
      revision: -1,
      revisions: [],
    },
    { id: 'end', type: 'text', text: '' },
  ],
  notes: { p1: 'A note in the margin' },
  chats: { data: [{ me: true, text: 'An earlier question' }] },
  history: [],
})
const blank = (): Story => ({
  ...older(),
  id: 'blank',
  title: '',
  blocks: [{ id: 'only', type: 'text', text: '' }],
  notes: {},
  chats: {},
})

beforeEach(() => {
  localStorage.clear()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ configured: false }) }))
  vi.stubGlobal('scrollTo', vi.fn())
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
  )
  vi.mocked(saveWorkspace).mockReset().mockResolvedValue()
})

async function open(story: Story) {
  vi.mocked(loadWorkspace).mockReset().mockResolvedValue([story])
  const view = render(<App initialStoryId={story.id} />)
  await waitFor(() => expect(view.container.querySelector('.essay-main')).toBeTruthy())
  return view
}
/** What would be on disk after the last change. */
async function saved(): Promise<Story> {
  await act(async () => {
    await new Promise((done) => setTimeout(done, 200))
  })
  const calls = vi.mocked(saveWorkspace).mock.calls
  return (calls[calls.length - 1][0] as Story[])[0]
}
const chartOf = (story: Story) =>
  story.blocks.find((b): b is MagicBlock => b.type === 'magic' && b.revision >= 0)!

describe('stories saved before this version', () => {
  it('opens every block with its writing, chart, versions and unfinished prompt', async () => {
    const { container } = await open(older())
    expect(screen.getByDisplayValue('A half written idea')).toBeTruthy()
    expect(screen.getByDisplayValue('An older chart, as bars')).toBeTruthy()
    expect(container.querySelectorAll('.artifact-chart .chart-bar')).toHaveLength(2)
    expect(container.textContent).toContain('First paragraph.')
    expect(container.textContent).toContain('A note in the margin')
    expect(container.textContent).toContain('VERSION 2 / 2')
    fireEvent.click(screen.getByRole('button', { name: 'Undo edit' }))
    expect(screen.getByDisplayValue('An older chart')).toBeTruthy()
    expect(container.querySelectorAll('.artifact-chart .chart-line')).toHaveLength(1)
  })
  it('changes nothing in the saved story just by opening it', async () => {
    const before = older()
    await open(older())
    const after = await saved()
    expect(after.blocks).toEqual(before.blocks)
    expect(after.style).toEqual(before.style)
    expect(after.chats).toEqual(before.chats)
  })
  it('round trips old and new stories through a .folio file, and publishes both', async () => {
    const story = older()
    expect(readBackup(backup(story)).blocks).toEqual(story.blocks)
    expect(exportHtml(story)).toContain('An older chart, as bars')
    expect(exportHtml(story)).not.toContain('datasets')
  })
  it('lets an older chart be changed column by column without adding a version', async () => {
    const { container } = await open(older())
    fireEvent.mouseDown(container.querySelector('.magic-surface.has-artifact')!)
    fireEvent.click(container.querySelector('.magic-surface.has-artifact')!)
    fireEvent.click(screen.getByRole('button', { name: 'Open data' }))
    const drawer = within(screen.getByRole('region', { name: 'Data' }))
    expect(drawer.getByRole('button', { name: 'Median' }).getAttribute('aria-pressed')).toBe('true')
    expect(drawer.queryByRole('button', { name: 'Add to story' })).toBeNull()
    fireEvent.click(drawer.getByRole('button', { name: 'Range' }))
    const chart = chartOf(await saved())
    expect(chart.revisions).toHaveLength(2)
    expect(chart.revisions[1].output).toMatchObject({
      caption: 'An older chart, as bars',
      band: { label: 'Lower95 to Upper95' },
    })
    expect(chart.revisions[0]).toEqual((older().blocks[1] as MagicBlock).revisions[0])
  })
})

describe('data', () => {
  it('takes a pasted table, draws it, and puts it in the story in one press', async () => {
    const { container } = await open(blank())
    fireEvent.click(screen.getByRole('button', { name: 'Open data' }))
    const region = screen.getByRole('region', { name: 'Data' })
    expect(region.textContent).toContain('Drop, paste or choose a CSV')
    fireEvent.paste(region, { clipboardData: { getData: () => 'City\tVisits\nLisbon\t12\nTaipei\t30\n' } })
    const drawer = within(region)
    await waitFor(() => expect(drawer.getByRole('button', { name: 'Add to story' })).toBeTruthy())
    expect(region.querySelectorAll('.chart-bar')).toHaveLength(2)
    fireEvent.click(drawer.getByRole('button', { name: 'Add to story' }))
    expect(container.querySelectorAll('.essay-main .chart-bar')).toHaveLength(2)
    const story = await saved()
    expect(story.datasets).toHaveLength(1)
    expect(chartOf(story).revisions[0].output).toMatchObject({
      points: [
        { label: 'Lisbon', value: 12 },
        { label: 'Taipei', value: 30 },
      ],
    })
    // The same story survives a file round trip, and its unused parts are never published.
    expect(readBackup(backup(story))).toEqual(story)
    expect(JSON.stringify(publication({ ...story, blocks: [] }))).not.toContain('Lisbon')
    // Controls now edit the chart on the page.
    fireEvent.click(drawer.getByRole('button', { name: 'Line' }))
    expect(container.querySelectorAll('.essay-main .chart-line')).toHaveLength(1)
  })
  it('makes a chart from a magic block with only a file', async () => {
    const { container } = await open({
      ...blank(),
      datasets: [{ id: 'd', name: 'cities.csv', kind: 'data', content: 'City,Visits\nLisbon,12\nTaipei,30' }],
    })
    fireEvent.focus(container.querySelector('[data-id="only"]')!)
    fireEvent.click(screen.getByTitle(/^Add a block/))
    fireEvent.click(screen.getByRole('button', { name: 'chart' }))
    const block = within(screen.getByRole('complementary', { name: 'Chart to draw' }))
    fireEvent.click(block.getByRole('button', { name: 'cities.csv' }))
    fireEvent.click(block.getByRole('button', { name: 'Draw' }))
    expect(container.querySelectorAll('.essay-main .chart-bar')).toHaveLength(2)
  })
})

describe('asking for a visual', () => {
  it('chooses the kind on the line, asks in the margin, and leaves no switch behind', async () => {
    const { container } = await open(blank())
    fireEvent.focus(container.querySelector('[data-id="only"]')!)
    fireEvent.click(screen.getByTitle(/^Add a block/))
    expect([...container.querySelectorAll('.block-choice')].map((b) => b.textContent)).toEqual([
      'image',
      'graphic',
      'chart',
      'upload',
      'padding',
      'fancy text',
    ])
    fireEvent.click(screen.getByRole('button', { name: 'image' }))
    const ask = within(screen.getByRole('complementary', { name: 'Image to draw' }))
    expect(container.querySelector('.magic-surface textarea, .magic-surface button')).toBeNull()
    expect(ask.queryByRole('group')).toBeNull()
    expect((ask.getByRole('button', { name: 'Draw' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(ask.getByLabelText('Magic prompt'), { target: { value: 'A quiet harbor' } })
    expect((ask.getByRole('button', { name: 'Draw' }) as HTMLButtonElement).disabled).toBe(false)
    expect((await saved()).blocks[0]).toMatchObject({ mode: 'image', prompt: 'A quiet harbor' })
  })
})

describe('style', () => {
  it('saves as it changes, and one press goes back to how it was', async () => {
    const { container } = await open(older())
    fireEvent.click(screen.getByRole('button', { name: 'Open style' }))
    const panel = within(screen.getByRole('region', { name: 'Style panel' }))
    expect(panel.queryByText('Undo changes')).toBeNull()
    // Folded, Style shows this story's own theme and nobody else's.
    expect(container.querySelectorAll('.theme')).toHaveLength(1)
    expect(panel.getByRole('button', { name: 'Theme' }).textContent).toBe('Your own mix')
    fireEvent.click(panel.getByRole('button', { name: 'Theme' }))
    fireEvent.click(panel.getByRole('button', { name: 'Blueprint' }))
    expect(panel.getByRole('button', { name: 'Theme' }).textContent).toBe('Blueprint')
    expect((await saved()).style.bg).not.toBe('#eef0e6')
    fireEvent.click(panel.getByRole('button', { name: 'Undo changes' }))
    expect((await saved()).style).toEqual(older().style)
    expect(container.querySelectorAll('.theme')).toHaveLength(PRESETS.length + 1)
    fireEvent.click(panel.getByRole('button', { name: 'Theme' }))
    expect(panel.queryByRole('button', { name: 'Blueprint' })).toBeNull()
  })
  it('tries a theme on the page while the pointer rests there, and saves nothing', async () => {
    const { container } = await open(older())
    fireEvent.click(screen.getByRole('button', { name: 'Open style' }))
    fireEvent.click(screen.getByRole('button', { name: 'Theme' }))
    const themes = screen.getByRole('group', { name: 'Themes' })
    const page = container.querySelector('.write-root, [style*="--page-paper"]') as HTMLElement
    const paper = () => page.style.getPropertyValue('--paper')
    const before = paper()
    const over = new MouseEvent('pointermove', { bubbles: true })
    Object.defineProperties(over, { pointerType: { value: 'mouse' }, movementX: { value: 2 } })
    fireEvent(within(themes).getByRole('button', { name: 'Blueprint' }), over)
    await waitFor(() => expect(paper()).toBe('#2142a8'))
    expect(page.style.getPropertyValue('--page-paper')).toBe(before)
    expect((await saved()).style).toEqual(older().style)
    fireEvent.pointerOut(themes, { relatedTarget: document.body })
    await waitFor(() => expect(paper()).toBe(before))
  })
  it('opens at the look a magic block asks about', async () => {
    const { container } = await open(older())
    fireEvent.click(within(container).getByRole('button', { name: /^Look:/ }))
    expect(screen.getByRole('heading', { name: 'Graphics' })).toBeTruthy()
  })
})

describe('the size of a visual', () => {
  const tall = () => {
    const story = older()
    ;(story.blocks[1] as MagicBlock).revisions[1].output = {
      kind: 'html',
      html: '<p>Tall</p>',
      caption: 'Tall one',
    }
    return story
  }
  const frameOf = (container: HTMLElement) => container.querySelector<HTMLIFrameElement>('.artifact-frame')!
  const say = (source: Window | null, data: unknown) =>
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { source, data }))
    })

  it('follows its content up and down, and ignores other windows', async () => {
    const { container } = await open(tall())
    const frame = frameOf(container)
    expect(frame.style.height).toBe('330px')
    say(window, { folioHeight: 600 })
    expect(frame.style.height).toBe('330px')
    say(frame.contentWindow, { folioHeight: 900 })
    expect(frame.style.height).toBe('900px')
    say(frame.contentWindow, { folioHeight: 140 })
    expect(frame.style.height).toBe('140px')
  })
  it('keeps a size set by hand through versions, a file and publishing, and goes back to automatic', async () => {
    const { container } = await open(tall())
    const handle = screen.getByRole('button', { name: 'Resize' })
    fireEvent.pointerDown(handle, { clientX: 0, clientY: 0, button: 0 })
    fireEvent.pointerMove(handle, { clientX: 0, clientY: 90 })
    expect(frameOf(container).style.height).toBe('420px')
    fireEvent.pointerUp(handle)
    let story = await saved()
    expect((story.blocks[1] as MagicBlock).size).toEqual({ height: 420 })
    say(frameOf(container).contentWindow, { folioHeight: 200 })
    expect(frameOf(container).style.height).toBe('420px')
    fireEvent.click(screen.getByRole('button', { name: 'Undo edit' }))
    story = await saved()
    expect((story.blocks[1] as MagicBlock).size).toEqual({ height: 420 })
    expect(readBackup(backup(story)).blocks).toEqual(story.blocks)
    expect(publication(story).blocks.find((b) => b.type === 'artifact')).toMatchObject({
      size: { height: 420 },
    })
    fireEvent.doubleClick(screen.getByRole('button', { name: 'Resize' }))
    expect((await saved()).blocks[1]).not.toHaveProperty('size.height')
  })
  it('resizes from the keyboard', async () => {
    await open(tall())
    fireEvent.keyDown(screen.getByRole('button', { name: 'Resize' }), { key: 'ArrowUp', shiftKey: true })
    expect(((await saved()).blocks[1] as MagicBlock).size).toEqual({ height: 266 })
  })
  it('does a plain request in words at once, with no AI, no new version and an answer in the chat', async () => {
    const { container } = await open(tall())
    fireEvent.change(screen.getByLabelText('Edit instruction'), {
      target: { value: 'make it half the height' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send to chat' }))
    const story = await saved()
    const block = story.blocks[1] as MagicBlock
    expect(block.size).toEqual({ height: 165 })
    expect(block.revisions).toHaveLength(2)
    expect(block.editDraft).toBeUndefined()
    expect(story.chats.chart.map((m) => m.text)).toEqual([
      'make it half the height',
      'Resized. The drawing itself is unchanged.',
    ])
    expect(frameOf(container).style.height).toBe('165px')
  })
})

describe('writing', () => {
  it('moves from the title into the first line on Enter', async () => {
    const { container } = await open(older())
    const title =
      container.querySelector<HTMLElement>('[data-id="title"]') || container.querySelector('textarea')!
    title.focus()
    fireEvent.keyDown(title, { key: 'Enter' })
    expect((await saved()).title).toBe('Saved before')
    expect(document.activeElement).not.toBe(title)
  })
  it('dates a story by when it was written, not by the day it is read', () => {
    const now = new Date(2026, 11, 24, 12)
    const born = 'b' + new Date(2026, 8, 15, 9).getTime().toString(36) + '0'
    expect(dateOf({ id: born, date: 'TODAY' }, now)).toMatch(/^SEP 15$/)
    expect(dateOf({ id: 'b' + now.getTime().toString(36) + '0', date: 'TODAY' }, now)).toBe('TODAY')
    expect(dateOf({ id: 's-notebook', date: 'DEMO' }, now)).toBe('DEMO')
  })
})

describe('style and menus', () => {
  it('keeps every template readable, portable and set in its own title', () => {
    const light = (hex: string) => {
      const [r, g, b] = [1, 3, 5]
        .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
        .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    for (const { style } of PRESETS) {
      const grounds = [
        style.bg,
        ...(style.backdrop === 'gradient'
          ? [style.backgroundFrom!, style.backgroundVia!, style.backgroundTo!]
          : []),
      ]
      for (const ground of grounds) {
        const [high, low] = [light(ground), light(style.ink)].sort((a, b) => b - a)
        expect((high + 0.05) / (low + 0.05)).toBeGreaterThan(4.5)
      }
      const story = { ...older(), style }
      expect(readBackup(backup(story)).style).toEqual(style)
      expect(publication(story).style.title).toBe(style.title)
    }
  })
  it('sets a title and publishes it the same way', async () => {
    await open(older())
    fireEvent.click(screen.getByRole('button', { name: 'Open style' }))
    fireEvent.click(screen.getByRole('button', { name: 'Text' }))
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Title' })).getByRole('button', { name: 'Italic' }),
    )
    const story = await saved()
    expect(story.style.title).toBe('italic')
    expect(exportHtml(story)).toContain('font-style:italic')
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Title' })).getByRole('button', { name: 'Plain' }),
    )
    expect((await saved()).style.title).toBeUndefined()
  })
  it('opens the block menu, offers only what can be done, and closes with Escape', async () => {
    await open(older())
    const dots = screen.getByRole('button', { name: 'Artifact settings' })
    fireEvent.click(dots)
    const menu = within(screen.getByRole('group', { name: 'Artifact settings choices' }))
    expect(menu.getByRole('button', { name: 'Column' }).getAttribute('aria-pressed')).toBe('true')
    // No AI is connected, so there is no question about who draws.
    expect(menu.queryByRole('group', { name: 'Generation provider' })).toBeNull()
    fireEvent.click(menu.getByRole('button', { name: 'Full bleed' }))
    expect(chartOf(await saved()).layout).toBe('full-bleed')
    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByRole('group', { name: 'Artifact settings choices' })).toBeNull()
  })
  it('keeps chat settings with the conversation and the web switch with the message', async () => {
    await open(older())
    fireEvent.click(screen.getByRole('button', { name: 'Open chat' }))
    fireEvent.click(screen.getByRole('button', { name: 'Browse the web' }))
    fireEvent.change(screen.getByLabelText('Public search topic'), { target: { value: 'whales' } })
    fireEvent.click(screen.getByRole('button', { name: 'Chat settings' }))
    fireEvent.change(screen.getByLabelText('Chat system prompt'), { target: { value: 'Ask me things.' } })
    expect((await saved()).chatSettings).toEqual({
      browsing: true,
      searchTopic: 'whales',
      systemPrompt: 'Ask me things.',
    })
    fireEvent.click(screen.getByRole('button', { name: "Back to Folio's own" }))
    expect((await saved()).chatSettings?.systemPrompt).toBeUndefined()
  })
})
