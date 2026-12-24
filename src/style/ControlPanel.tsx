import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { FONTS, BACKDROP_NAMES } from '../model/constants'
import type { WriteCtl } from '../write/ctl'
import StyleCategories, { type Category } from './StyleCategories'
import { PRESETS, sameAppearance } from './presets'
import StyleWorkspace from './StyleWorkspace'
import { LookFace, lookName } from './Look'
import { gradientCss } from './backgrounds'
import { titleLook } from '../model/title'
import type { CustomStyleCategory, Style, StylePreset } from '../model/types'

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
            <Themes ctl={ctl} presets={presets} selected={selected?.id} />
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

/** Each face is sized to look the same height on its strip. */
const NAME_SIZE = { plain: 17, large: 22, italic: 21, heavy: 19 }

/** How long the pointer rests on a theme before the page tries it on. */
const REST_MS = 140

/** A swatch book: strips of the real paper, each with its name in the theme's own title face. */
function Themes({ ctl, presets, selected }: { ctl: WriteCtl; presets: StylePreset[]; selected?: string }) {
  const rest = useRef<ReturnType<typeof setTimeout>>()
  const { tryOn, S } = ctl
  const letGo = () => {
    clearTimeout(rest.current)
    tryOn(null)
  }
  useEffect(
    () => () => {
      clearTimeout(rest.current)
      tryOn(null)
    },
    [],
  )
  return (
    <div className="themes" role="group" aria-label="Themes" onPointerLeave={letGo}>
      {presets.map((p) => {
        const style = { ...p.style, imageModel: S.imageModel }
        return (
          <button
            className="theme"
            key={p.id}
            aria-pressed={selected === p.id}
            style={{ background: paperOf(p.style), color: p.style.ink }}
            onPointerMove={(e) => {
              // The panel can also slide in under a pointer that isn't moving; that asks for nothing.
              if (e.pointerType !== 'mouse' || (!e.movementX && !e.movementY)) return
              clearTimeout(rest.current)
              rest.current = setTimeout(() => tryOn(style), REST_MS)
            }}
            onClick={() => {
              letGo()
              ctl.setDraft(style)
            }}
          >
            <span style={{ ...titleLook(p.style), fontSize: NAME_SIZE[p.style.title || 'plain'] }}>
              {p.name}
            </span>
          </button>
        )
      })}
    </div>
  )
}
