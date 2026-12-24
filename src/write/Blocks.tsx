import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { FONTS, MONO } from '../model/constants'
import type { Block, MagicMode } from '../model/types'
import AutoTextarea from '../ui/AutoTextarea'
import type { WriteCtl } from './ctl'
import MagicBlock from '../magic/MagicBlock'
import { COLUMN } from '../magic/size'
import MarginNote from './MarginNote'
import FancyBlock from '../fancy/FancyBlock'

const mono: CSSProperties = {
  font: `400 10px ${MONO}`,
  letterSpacing: '1.5px',
}
const hairline: CSSProperties = {
  display: 'flex',
  gap: 16,
  alignItems: 'baseline',
  borderTop: '1px solid currentColor',
  paddingTop: 10,
}

/** What a new line can become. What kind of visual it is gets settled here, so the block never asks again. */
const CHOICES: { name: string; type: 'magic' | 'media' | 'padding' | 'fancy'; mode?: MagicMode }[] = [
  { name: 'image', type: 'magic', mode: 'image' },
  { name: 'graphic', type: 'magic', mode: 'graphics' },
  { name: 'chart', type: 'magic', mode: 'data' },
  { name: 'upload', type: 'media' },
  { name: 'padding', type: 'padding' },
  { name: 'fancy text', type: 'fancy' },
]

/** Removing a block stays beside it, however wide the writer made it. */
const beside = (b: Block) => {
  const width = b.type === 'magic' && b.revision >= 0 && b.layout !== 'full-bleed' ? b.size?.width || 0 : 0
  return width > COLUMN ? `calc((100% - min(${width}px, max(100%, 100cqw - 240px))) / 2 - 40px)` : -52
}

export default function Blocks({ ctl }: { ctl: WriteCtl }) {
  return (
    <>
      {ctl.story.blocks.map((b, i) => (
        <BlockRow key={b.id} ctl={ctl} b={b} i={i} />
      ))}
    </>
  )
}

function BlockRow({ ctl, b, i }: { ctl: WriteCtl; b: Block; i: number }) {
  const { V, story } = ctl
  const sel = ctl.sel === b.id
  const hov = ctl.blockHover === b.id
  const [noteAwake, setNoteAwake] = useState(false)
  const [noteHeld, setNoteHeld] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const wakeNote = () => {
    setNoteAwake(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setNoteAwake(false), 1800)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  const pickerOpen = ctl.picker === b.id
  const text = 'text' in b ? b.text : ''
  const showPlus = b.type === 'text' && !b.text && (sel || hov || pickerOpen)
  const showDelete = b.type !== 'text' && (sel || hov)
  const hasNote = story.notes[b.id] !== undefined
  useEffect(() => {
    if (hasNote) {
      clearTimeout(timer.current)
      setNoteAwake(false)
      setNoteHeld(false)
    }
  }, [hasNote])
  const fullBleed =
    b.type === 'magic' && b.layout === 'full-bleed' && (b.revision >= 0 || b.status === 'rendering')
  const showNoteGhost =
    !hasNote &&
    b.type !== 'padding' &&
    b.type !== 'magic' &&
    b.type !== 'fancy' &&
    (!!text || b.type !== 'text')
  const placeholder = i === 0 && !text ? 'Begin.' : ''

  return (
    <div
      data-block-id={b.id}
      className={fullBleed ? 'block-row-full-bleed' : undefined}
      onMouseEnter={() => ctl.hoverBlock(b.id)}
      onMouseLeave={() => ctl.hoverBlock(null)}
      onClick={() => ctl.selectBlock(b.id)}
      style={{
        position: 'relative',
        display: fullBleed ? 'grid' : 'flex',
        gridTemplateColumns: fullBleed ? 'subgrid' : undefined,
        flexDirection: 'column',
        rowGap: 14,
      }}
    >
      {showPlus && (
        <button
          // Keep the caret on the line, so choosing nothing means simply typing on.
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation()
            ctl.togglePicker(b.id)
          }}
          title="Add a block: image, graphic, chart, upload, padding or fancy text"
          style={{
            position: 'absolute',
            zIndex: 6,
            left: -56,
            top: 0,
            width: 28,
            height: ctl.lineH,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            font: `300 26px/1 ${FONTS['Instrument Sans']}`,
            opacity: pickerOpen ? 1 : 0.45,
            transform: pickerOpen ? 'rotate(45deg)' : 'none',
            transition: 'transform .25s, opacity .2s',
          }}
        >
          <span style={{ display: 'block', marginTop: -3 }}>+</span>
        </button>
      )}

      {pickerOpen && (
        <div
          className="block-choices"
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '4px 24px',
            minHeight: ctl.lineH,
            fontSize: V.size,
          }}
        >
          {CHOICES.map((c) => (
            <button
              key={c.name}
              className="block-choice"
              onClick={(e) => {
                e.stopPropagation()
                ctl.pickType(b.id, c.type, c.mode)
              }}
            >
              {c.name}
            </button>
          ))}
        </div>
      )}

      {b.type === 'text' && (
        <AutoTextarea
          className="prose-input"
          data-id={b.id}
          placeholder={placeholder}
          value={b.text}
          rich={{
            marks: story.formatting?.[b.id],
            onChange: (v, m) => ctl.setBlockText(b.id, v, m),
          }}
          onChange={(e) => ctl.setBlockText(b.id, e.currentTarget.value)}
          onKeyDown={(e) => ctl.blockKey(e, b.id)}
          onFocus={() => ctl.focusBlock(b.id)}
          onSelect={(e) => {
            const el = e.currentTarget
            ctl.selText(b.id, el.value.slice(el.selectionStart, el.selectionEnd).trim())
          }}
          style={{ textWrap: 'pretty' } as CSSProperties}
        />
      )}

      {b.type === 'fancy' && <FancyBlock b={b} ctl={ctl} />}

      {b.type === 'magic' && <MagicBlock ctl={ctl} b={b} />}

      {b.type === 'media' &&
        (!b.src ? (
          <label
            style={{
              border: '1px dashed rgba(128,128,128,.5)',
              height: 180,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontSize: 13,
              opacity: 0.6,
              cursor: 'pointer',
            }}
          >
            <span>drop an image, or click to choose</span>
            <span style={mono}>JPG · PNG · SVG</span>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const f = e.currentTarget.files?.[0]
                if (f) ctl.pickMedia(b.id, f)
              }}
              style={{ display: 'none' }}
            />
          </label>
        ) : (
          <>
            <img
              src={b.src}
              alt=""
              style={{
                width: '100%',
                display: 'block',
                animation: 'fadein 1.2s ease both',
              }}
            />
            <div style={{ ...hairline, gap: 14, paddingTop: 8, marginTop: 10 }}>
              <span style={{ ...mono, opacity: 0.5, flex: 'none' }}>CAPTION</span>
              <AutoTextarea
                rich={{
                  marks: story.formatting?.[b.id],
                  onChange: (v, m) => ctl.setBlockText(b.id, v, m),
                }}
                data-id={b.id}
                placeholder="what the reader should know about this image"
                value={b.text}
                onChange={(e) => ctl.setBlockText(b.id, e.currentTarget.value)}
                onKeyDown={(e) => ctl.blockKey(e, b.id)}
                style={{
                  fontSize: 13,
                  lineHeight: 1.5,
                  opacity: 0.75,
                  flex: 1,
                }}
              />
            </div>
          </>
        ))}

      {b.type === 'padding' && (
        <div
          style={{
            position: 'relative',
            height: b.h,
            outline: sel || hov ? '1px dashed rgba(128,128,128,.4)' : '1px dashed transparent',
            transition: 'outline-color .2s',
          }}
        >
          <div
            style={{
              position: 'absolute',
              left: -64,
              top: '50%',
              transform: 'translateY(-50%)',
              ...mono,
              opacity: sel || hov ? 1 : 0,
            }}
          >
            {b.h}
          </div>
          <div
            onMouseDown={(e) => ctl.padDown(e, b.id, b)}
            style={{
              position: 'absolute',
              left: '50%',
              bottom: -6,
              width: 24,
              height: 11,
              marginLeft: -12,
              border: '1px solid currentColor',
              background: V.bg,
              cursor: 'ns-resize',
              opacity: sel || hov ? 1 : 0,
            }}
          />
        </div>
      )}

      {hasNote && b.type !== 'magic' && b.type !== 'fancy' && (
        <MarginNote label="Margin note">
          <AutoTextarea
            className="prose-input"
            data-id={'n-' + b.id}
            placeholder="a note in the margin"
            value={story.notes[b.id]}
            onChange={(e) => ctl.setNote(b.id, e.currentTarget.value)}
            rich={{
              marks: story.formatting?.['n-' + b.id],
              onChange: (v, m) => ctl.setNote(b.id, v, m),
            }}
            onBlur={() => ctl.noteBlur(b.id)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Escape') {
                e.preventDefault()
                ctl.leaveNote(b.id)
              }
            }}
            onClick={(e) => e.stopPropagation()}
            style={{ fontFamily: FONTS[V.bodyFont] }}
          />
        </MarginNote>
      )}
      {showNoteGhost && (
        <div
          className="note-add-bar"
          onMouseEnter={wakeNote}
          onMouseMove={wakeNote}
          onMouseLeave={() => {
            clearTimeout(timer.current)
            setNoteAwake(false)
          }}
        >
          <button
            className="note-add"
            onClick={(e) => {
              e.stopPropagation()
              ctl.addNote(b.id)
            }}
            style={{
              ...mono,
              opacity: noteHeld ? 0.8 : noteAwake ? 0.45 : 0,
              whiteSpace: 'nowrap',
              transition: 'opacity .2s',
            }}
            onFocus={() => setNoteHeld(true)}
            onBlur={(e) => setNoteHeld(e.currentTarget.matches(':hover'))}
            onMouseEnter={() => setNoteHeld(true)}
            onMouseLeave={(e) => setNoteHeld(document.activeElement === e.currentTarget)}
          >
            + NOTE
          </button>
        </div>
      )}
      {showDelete && (
        <button
          className="hover-full block-delete"
          aria-label="Remove block"
          onClick={(e) => {
            e.stopPropagation()
            ctl.deleteBlock(b.id)
          }}
          style={{
            position: 'absolute',
            left: beside(b),
            top: '50%',
            transform: 'translateY(-50%)',
            height: ctl.lineH,
            width: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            ...mono,
            opacity: 0.35,
          }}
        >
          ✕
        </button>
      )}
    </div>
  )
}
