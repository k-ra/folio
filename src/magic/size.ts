import type { ArtifactOutput, BlockSize, MagicBlock, MagicLayout } from '../model/types'

/** The writing column. A visual wider than this uses the margins, evenly on both sides. */
export const COLUMN = 560
const MIN = { width: 160, height: 80 }
const MAX = 2400
type Side = 'width' | 'height'
interface Change {
  times?: number
  px?: number
}
export type SizeAsk = { layout: MagicLayout } | { auto: true } | Partial<Record<Side, Change>>

const round = (side: Side, value: number) => Math.round(Math.max(MIN[side], Math.min(MAX, value)))
export const cleanSize = (size: BlockSize): BlockSize | undefined => {
  const next: BlockSize = {}
  if (size.width) next.width = round('width', size.width)
  if (size.height) next.height = round('height', size.height)
  return next.width || next.height ? next : undefined
}

const FRACTION: Record<string, number> = {
  half: 0.5,
  'a third': 1 / 3,
  third: 1 / 3,
  'a quarter': 0.25,
  quarter: 0.25,
  twice: 2,
  double: 2,
  triple: 3,
}
const amount = '(half|a third|third|a quarter|quarter|twice|double|triple|\\d+(?:\\.\\d+)? ?(?:%|percent))'
const pixels = '(\\d{2,4}) ?(?:px|pixels?)?'
const times = (words: string) => FRACTION[words] ?? parseFloat(words) / 100
const both = (change: Change): SizeAsk => ({ width: change, height: change })

/** One plain request about size and nothing else. Anything it does not fully understand is not a size. */
function clause(text: string): SizeAsk | null {
  let t = ` ${text} `
    .replace(/[.!?]/g, ' ')
    .replace(/\b(please|can you|could you|would you|just|now|then|also|instead)\b/g, ' ')
    .replace(/\b(make|set|resize|scale|change|turn|go|put|keep|give|let|have)\b/g, ' ')
    .replace(
      /\b(it|its|this|that|(the|this|that|my) (whole |entire )?(chart|graph|image|picture|visual|graphic|drawing|diagram|illustration|block|frame|artifact|thing))\b('s)?/g,
      ' ',
    )
  const soft = /\b(a (little|tiny)( bit)?|a bit|slightly|somewhat)\b/
  const strong = /\b(much|a lot|lots|way|far|significantly)\b/
  const step = soft.test(t) ? 1.12 : strong.test(t) ? 1.6 : 1.25
  t = t
    .replace(soft, ' ')
    .replace(strong, ' ')
    .replace(/\b(to|be|by|at|in)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  const is = (pattern: string) => new RegExp(`^(?:${pattern})$`).exec(t)
  if (
    is(
      '(?:back )?(?:the )?(?:automatic|auto|original|default|normal|natural)(?: size)?|(?:reset|undo)(?: the)? size|fit(?: the)? contents?',
    )
  )
    return { auto: true }
  if (is('(?:the )?full(?: |-)?(?:width|bleed)|edge edge|the whole page|(?:the )?full(?: |-)?page width'))
    return { layout: 'full-bleed' }
  if (is('(?:back )?(?:the )?(?:column|text)(?: |-)?(?:width)?')) return { layout: 'column' }
  if (is('wider')) return { width: { times: step } }
  if (is('narrower')) return { width: { times: 1 / step } }
  if (is('taller|higher')) return { height: { times: step } }
  if (is('shorter')) return { height: { times: 1 / step } }
  if (is('bigger|larger|enlarge')) return both({ times: step })
  if (is('smaller|shrink')) return both({ times: 1 / step })
  let m = is(`${amount}(?: (?:of|as))?(?: the)? (width|height|size|wide|tall|high|big|large)(?: as)?`)
  if (m) {
    const change = { times: times(m[1]) }
    if (!(change.times > 0)) return null
    return /width|wide/.test(m[2])
      ? { width: change }
      : /height|tall|high/.test(m[2])
        ? { height: change }
        : both(change)
  }
  m = is(`${amount} (wider|narrower|taller|shorter|bigger|larger|smaller)`)
  if (m && /%|percent/.test(m[1])) {
    const by = times(m[1])
    const factor = /narrower|shorter|smaller/.test(m[2]) ? 1 - by : 1 + by
    if (!(factor > 0)) return null
    const change = { times: factor }
    return /wider|narrower/.test(m[2])
      ? { width: change }
      : /taller|shorter/.test(m[2])
        ? { height: change }
        : both(change)
  }
  m = is(`${pixels}(?: wide)? ?(?:x|×|\\*|and| )(?: )?${pixels}(?: (?:tall|high))?`)
  if (m) return { width: { px: Number(m[1]) }, height: { px: Number(m[2]) } }
  m = is(`${pixels} (wide|tall|high)`) || null
  if (m) return { [m[2] === 'wide' ? 'width' : 'height']: { px: Number(m[1]) } }
  m = is(`(?:the )?(width|height)(?: of)? ${pixels}`)
  if (m) return { [m[1]]: { px: Number(m[2]) } }
  return null
}

/** `rest` is true when the request also asks for something only a redraw can do. */
export function readSize(text: string): { asks: SizeAsk[]; rest: boolean } | null {
  const plain = text.toLowerCase().trim()
  if (!plain || plain.length > 400 || /^(caption|title)\s*:/.test(plain)) return null
  const whole = clause(plain)
  if (whole) return { asks: [whole], rest: false }
  const parts = plain.split(/\s*(?:,|;|\band\b|\bbut\b|\bthen\b|\. )\s*/).filter(Boolean)
  const read = parts.map(clause)
  const asks = read.filter((ask): ask is SizeAsk => !!ask)
  return asks.length ? { asks, rest: asks.length < parts.length } : null
}

export interface Measured {
  width: number
  height: number
  /** The widest a visual can be here without reaching the page's own controls. */
  room: number
}
/** What the writer is looking at, since "wider" means wider than this. */
export function measure(id: string): Measured {
  const block = typeof document === 'undefined' ? null : document.querySelector(`[data-testid="magic-${id}"]`)
  const seen = block
    ?.querySelector('.artifact-frame, .artifact-image, .artifact-chart')
    ?.getBoundingClientRect()
  const column = block?.parentElement?.getBoundingClientRect().width || COLUMN
  const sheet = block?.closest('.essay-sheet')?.getBoundingClientRect().width || 0
  return {
    width: seen?.width || COLUMN,
    height: seen?.height || 330,
    room: Math.max(column, sheet - 240),
  }
}

export function applySize(
  block: Pick<MagicBlock, 'size' | 'layout'>,
  asks: SizeAsk[],
  now: Measured,
  kind: ArtifactOutput['kind'],
): Pick<MagicBlock, 'size' | 'layout'> {
  let { size, layout } = block
  for (const ask of asks) {
    if ('auto' in ask) size = undefined
    else if ('layout' in ask) {
      layout = ask.layout
      size = cleanSize({ height: size?.height })
    } else {
      const next: BlockSize = { ...size }
      // An image keeps its proportions, so changing one side changes both.
      const width = ask.width || (kind === 'image' && ask.height?.times ? ask.height : undefined)
      if (width) {
        next.width = Math.min(now.room, width.px ?? now.width * width.times!)
        layout = 'column'
        if (kind === 'image') delete next.height
      }
      if (ask.height && (kind !== 'image' || (ask.height.px && !ask.width)))
        next.height = ask.height.px ?? now.height * ask.height.times!
      size = cleanSize(next)
    }
  }
  return { size, layout }
}
