import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { FONTS, BACKDROP_NAMES } from '../model/constants'
import type { WriteCtl } from '../write/ctl'
import StyleCategories, { type Category } from './StyleCategories'
import { PRESETS, sameAppearance } from './presets'
import StyleWorkspace from './StyleWorkspace'
import { LookFace, lookName } from './Look'
import { gradientCss } from './backgrounds'
import { excerptOf } from '../model/util'
import { titleLook } from '../model/title'
import type { CustomStyleCategory, Style } from '../model/types'

const CATEGORIES: { id: Category; name: string }[] = [
  { id: 'type', name: 'Text' },
  { id: 'page', name: 'Background' },
  { id: 'image', name: 'Images' },
  { id: 'graphics', name: 'Graphics' },
  { id: 'data', name: 'Data' },
]
const known = (value?: string) => CATEGORIES.find((c) => c.id === value)?.id || null

export default function ControlPanel({ ctl }: { ctl: WriteCtl }) {
  const asked = ctl.panel?.kind === 'style' ? ctl.panel.category : undefined
  const [category, setCategory] = useState<Category | null>(() => known(asked))
  const [name, setName] = useState('')
  const [saving, setSaving] = useState(false)
  const [styleInputs, setStyleInputs] = useState<Partial<Record<CustomStyleCategory, string>>>({})
  const panel = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const previousCategory = useRef<string | null>(null)
  // A magic block can ask for its own look while Style is already open.
  useLayoutEffect(() => {
    if (asked) setCategory(known(asked))
  }, [ctl.panel])
  useLayoutEffect(() => {
    if (category) heading.current?.focus({ preventScroll: true })
    else if (previousCategory.current)
      panel.current
        ?.querySelector<HTMLButtonElement>(`[data-category="${previousCategory.current}"]`)
        ?.focus({ preventScroll: true })
    previousCategory.current = category
  }, [category])
  const d = ctl.S
  const presets = [...PRESETS, ...(ctl.story.presets || [])]
  const selected = presets.find((p) => sameAppearance(p.style, d))
  const values: Record<Category, string> = {
    type: d.bodyFont === d.headerFont ? d.bodyFont : `${d.headerFont}, ${d.bodyFont}`,
    page: d.customStyles?.page?.name || d.customStyles?.palette?.name || BACKDROP_NAMES[d.backdrop],
    image: lookName('image', d),
    graphics: lookName('graphics', d),
    data: lookName('data', d),
  }
  const title = CATEGORIES.find((c) => c.id === category)?.name || 'Style'
  return (
    <section ref={panel} className="control-panel" aria-label="Style panel">
      <header className="panel-header">
        <div>
          {category && (
            <button className="style-back" aria-label="Back to Style" onClick={() => setCategory(null)}>
              ← Style
            </button>
          )}
          <h2 ref={heading} tabIndex={-1}>
            {title}
          </h2>
        </div>
        <button aria-label="Close style" onClick={() => ctl.togglePanel('style')}>
          ×
        </button>
      </header>
      <div className={`control-scroll ${category ? 'goes-in' : 'comes-back'}`} key={category || 'overview'}>
        {!category && (
          <>
            <div className="theme-grid" role="group" aria-label="Themes">
              {presets.map((p) => (
                <button
                  className="theme-card"
                  key={p.id}
                  aria-label={p.name}
                  aria-pressed={selected?.id === p.id}
                  onClick={() => ctl.setDraft({ ...p.style, imageModel: d.imageModel })}
                >
                  <ThemePage style={p.style} title={ctl.story.title} text={excerptOf(ctl.story)} />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
            {!selected &&
              (saving ? (
                <form
                  className="save-preset"
                  onSubmit={(e) => {
                    e.preventDefault()
                    if (name.trim()) {
                      ctl.savePreset(name.trim())
                      setSaving(false)
                    }
                  }}
                >
                  <input
                    aria-label="Preset name"
                    maxLength={40}
                    autoFocus
                    placeholder="Name this mix"
                    value={name}
                    onChange={(e) => setName(e.currentTarget.value)}
                  />
                  <button className="ink-pill" disabled={!name.trim()}>
                    Save
                  </button>
                </form>
              ) : (
                <button
                  className="soft-pill keep-mix"
                  onClick={() => {
                    setSaving(true)
                    setName('')
                  }}
                >
                  Keep this mix
                </button>
              ))}
            <div className="style-categories" aria-label="Current style choices">
              {CATEGORIES.map((c) => (
                <button
                  key={c.id}
                  className="style-category"
                  aria-label={c.name}
                  data-category={c.id}
                  onClick={() => setCategory(c.id)}
                >
                  <span>{c.name}</span>
                  <span className="style-choice" title={values[c.id]}>
                    {values[c.id]}
                  </span>
                  {c.id === 'type' ? (
                    <span
                      className="look-face is-type"
                      aria-hidden="true"
                      style={{ fontFamily: FONTS[d.headerFont] }}
                    >
                      Aa
                    </span>
                  ) : c.id === 'page' ? (
                    <span className="look-face" aria-hidden="true" style={{ background: paperOf(d) }}>
                      <i style={{ background: d.ink }} />
                    </span>
                  ) : (
                    <LookFace mode={c.id} style={d} />
                  )}
                </button>
              ))}
            </div>
          </>
        )}
        {category && (
          <div id="style-detail" className="category-detail">
            {category === 'graphics' || category === 'data' || category === 'page' ? (
              <StyleWorkspace
                category={category}
                ctl={ctl}
                input={styleInputs[category] || ''}
                setInput={(value) => setStyleInputs((old) => ({ ...old, [category]: value }))}
              />
            ) : (
              <StyleCategories category={category} ctl={ctl} />
            )}
          </div>
        )}
      </div>
      <footer className="control-footer">
        {ctl.styleBefore && (
          <button className="soft-pill" onClick={ctl.resetStyle}>
            Undo changes
          </button>
        )}
      </footer>
    </section>
  )
}

const paperOf = (style: Style) =>
  style.backdrop === 'gradient'
    ? gradientCss(style)
    : style.backdrop === 'image' && style.backdropSrc
      ? `url(${JSON.stringify(style.backdropSrc)}) center / cover ${style.bg}`
      : style.bg

const SAMPLE = { plain: 11, large: 15, italic: 15, heavy: 14.5 }

const DRAWINGS: Record<Style['chartStyle'], string> = {
  line: 'M0 30C14 30 18 9 32 12S52 34 66 26 88 6 100 10',
  bar: 'M10 40V24M22 40V14M34 40V28M46 40V8M58 40V19M70 40V12M82 40V26M94 40V5',
  area: 'M0 40V28C16 26 22 12 38 16S62 32 76 22 92 12 100 14V40Z',
}
function Drawing({ shape }: { shape: Style['chartStyle'] }) {
  return (
    <svg viewBox="0 0 100 40" preserveAspectRatio="none">
      <path
        d={DRAWINGS[shape]}
        fill={shape === 'area' ? 'currentColor' : 'none'}
        fillOpacity=".22"
        stroke="currentColor"
        strokeWidth={shape === 'bar' ? 5 : 1}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}

/** A theme is easiest to judge on the writer's own first lines. */
function ThemePage({ style, title, text }: { style: Style; title: string; text: string }) {
  return (
    <span
      className="theme-page"
      aria-hidden="true"
      style={
        { background: paperOf(style), color: style.ink, fontFamily: FONTS[style.bodyFont] } as CSSProperties
      }
    >
      <b style={{ ...titleLook(style), fontSize: SAMPLE[style.title || 'plain'] }}>{title || 'Untitled'}</b>
      <span>{text.slice(0, 160)}</span>
      <Drawing shape={style.chartStyle} />
    </span>
  )
}
