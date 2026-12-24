import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { BlockSize, MagicBlock as Magic, MagicMode } from '../model/types'
import type { WriteCtl } from '../write/ctl'
import AutoTextarea from '../ui/AutoTextarea'
import { currentRevision, hasUnsentInstruction, marginInstruction } from './state'
import { readAttachment } from './data'
import ArtifactView from './ArtifactView'
import Loading from './Loading'
import MarginNote from '../write/MarginNote'
import ArtifactMenu, { Attachments, DrawnBy, Versions, WidthChoice } from './ArtifactControls'
import Menu, { MenuRow } from '../ui/Menu'
import AIConnection from '../ai/AIConnection'
import { buildChart, readTable, storyFiles, suggest } from '../data/table'
import Look from '../style/Look'
import SizeHandle from './SizeHandle'
import { COLUMN } from './size'
import { sourceCaption } from './source'

const MODES: { id: MagicMode; label: string; placeholder: string; face: string }[] = [
  {
    id: 'image',
    label: 'Image',
    placeholder: 'Something you can almost see',
    face: 'M2 19C6 11 9 9 13 13.5s7 4.5 13-2M19.5 7.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  },
  {
    id: 'graphics',
    label: 'Graphic',
    placeholder: 'A diagram, a little world, something to play with',
    face: 'M22 12a8 8 0 1 1-16 0 8 8 0 0 1 16 0ZM14 1v22M2 12h24',
  },
  {
    id: 'data',
    label: 'Chart',
    placeholder: 'What the numbers should show',
    face: 'M2 20 9.5 11l6 5L26 4',
  },
]

export default function MagicBlock({ b, ctl }: { b: Magic; ctl: WriteCtl }) {
  const [uploadError, setUploadError] = useState('')
  const surface = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(278)
  const revision = currentRevision(b),
    working = b.status === 'rendering'
  const unsent = hasUnsentInstruction(b)
  const kind = MODES.find((m) => m.id === b.mode)!
  const ask = useRef<HTMLTextAreaElement>(null)
  const cutOut = (b.imageBackground || ctl.V.imageBackground) === 'transparent'
  const fullBleed = b.layout === 'full-bleed' && (!!revision || working)
  useEffect(() => {
    // Sandboxed iframe clicks don't bubble. Observe focus on the frame element,
    // without reading its document or relaxing the artifact's isolation.
    let timer: ReturnType<typeof setTimeout>
    const selectFrame = () => {
      timer = setTimeout(() => {
        if (document.activeElement?.tagName === 'IFRAME' && surface.current?.contains(document.activeElement))
          ctl.selectBlock(b.id)
      }, 0)
    }
    window.addEventListener('blur', selectFrame)
    return () => {
      window.removeEventListener('blur', selectFrame)
      clearTimeout(timer)
    }
  }, [b.id, ctl.selectBlock])
  const actOnMargin = () => {
    if (working || (unsent && !marginInstruction(b).trim())) return
    if (unsent) void ctl.magic.generate(b.id, undefined, true)
    else ctl.openArtifactChat(b.id)
  }
  useLayoutEffect(() => {
    const el = surface.current
    if (!el || working) return
    const measure = () => setHeight(Math.max(1, el.clientHeight))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [working, revision])
  // While the corner is being dragged the block shows that size; letting go saves it.
  const [live, setLive] = useState<BlockSize | null>(null)
  const size = live || b.size
  const made = !fullBleed && revision ? size?.width : undefined
  const dataFile = b.mode === 'data' ? b.attachments.find((a) => a.kind === 'data') : undefined
  // Data already in the story is one press away; nobody uploads the same file twice.
  const waiting =
    b.mode === 'data' && !revision
      ? storyFiles(ctl.story).filter(
          (f) => !b.attachments.some((a) => a.name === f.name && a.content === f.content),
        )
      : []
  /** A file on its own is enough for a chart. Words ask for more than Folio draws by itself. */
  const create = () => {
    if (b.prompt.trim() || !dataFile) return void ctl.magic.generate(b.id)
    try {
      const table = readTable(dataFile)
      const start = suggest(table, dataFile.id)
      if (!start) throw new Error('This file has no column of numbers to draw.')
      ctl.drawChart(b.id, dataFile, buildChart(table, start.spec, start.shape))
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not draw that file.')
    }
  }
  const attach = async (files: File[]) => {
    setUploadError('')
    try {
      if (files.length + b.attachments.length > 4)
        throw new Error('Keep up to four attachments in a magic block.')
      ctl.magic.attach(b.id, await Promise.all(files.map(readAttachment)))
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not read that file.')
    }
  }
  return (
    <div
      className={[
        'magic-block',
        fullBleed ? 'is-full-bleed' : !revision && 'is-asking',
        made && 'is-made',
        made && made > COLUMN && 'is-wide',
        live && 'is-sizing',
      ]
        .filter(Boolean)
        .join(' ')}
      data-layout={b.layout || 'column'}
      data-testid={`magic-${b.id}`}
      style={
        {
          '--artifact-height': `${height}px`,
          ...(made ? { '--made-width': `${made}px` } : {}),
        } as CSSProperties
      }
      onClick={(e) => e.stopPropagation()}
    >
      <div
        ref={surface}
        className={`magic-surface ${revision ? 'has-artifact' : ''} ${ctl.sel === b.id ? 'is-selected' : ''}`}
        tabIndex={revision ? 0 : undefined}
        role={revision ? 'group' : undefined}
        aria-label={revision ? `${kind.label} artifact` : undefined}
        onClick={() => {
          ctl.selectBlock(b.id)
          ask.current?.focus()
        }}
        onFocus={() => ctl.selectBlock(b.id)}
        onDragOver={(e) => {
          e.preventDefault()
        }}
        onDrop={(e) => {
          e.preventDefault()
          if (!working) void attach([...e.dataTransfer.files])
        }}
      >
        {!revision && !working && (
          <svg className="kind-face" viewBox="0 0 28 24" fill="none" stroke="currentColor" aria-hidden="true">
            <path d={kind.face} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
        {working ? (
          <div className="magic-progress">
            <Loading treatment="weave" mode={b.mode} height={height} />
            <button className="cancel-generation" onClick={() => ctl.magic.cancel(b.id)}>
              Cancel
            </button>
          </div>
        ) : (
          revision && (
            <div className="artifact-reveal" key={revision.id}>
              <ArtifactView
                output={revision.output}
                style={{ ...ctl.V, strokeWidth: revision.style.strokeWidth }}
                fullBleed={fullBleed}
                size={size}
              />
            </div>
          )
        )}
        {revision && !working && (
          <SizeHandle
            id={b.id}
            size={b.size}
            image={revision.output.kind === 'image'}
            fullBleed={fullBleed}
            preview={setLive}
            commit={(next) => ctl.magic.setSize(b.id, next)}
          />
        )}
      </div>
      {!revision && (
        <MarginNote className="artifact-margin block-ask" label={`${kind.label} to draw`}>
          <div className="ask-kind">
            <span>{kind.label}</span>
            <Menu label="Prompt settings">
              {() => (
                <>
                  <WidthChoice b={b} ctl={ctl} />
                  {b.mode === 'image' && (
                    <MenuRow
                      icon="cutout"
                      onClick={() => ctl.magic.setImageBackground(b.id, cutOut ? 'opaque' : 'transparent')}
                    >
                      {cutOut ? 'Keep the background' : 'Remove background'}
                    </MenuRow>
                  )}
                  <DrawnBy b={b} ctl={ctl} />
                </>
              )}
            </Menu>
          </div>
          <AutoTextarea
            ref={ask}
            aria-label="Magic prompt"
            data-id={b.id}
            value={b.prompt}
            disabled={working}
            onFocus={() => ctl.selectBlock(b.id)}
            onChange={(e) => ctl.setBlockPrompt(b.id, e.currentTarget.value)}
            placeholder={kind.placeholder}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                create()
              }
            }}
            className="magic-prompt"
          />
          <Attachments b={b} ctl={ctl}>
            {waiting.map((file) => (
              <button key={file.id} className="soft-button" onClick={() => ctl.magic.attach(b.id, [file])}>
                {file.name}
              </button>
            ))}
            <Look mode={b.mode} style={ctl.V} open={ctl.openStyle} />
            {!ctl.magic.connected && b.mode !== 'data' && <AIConnection invite="Connect AI" />}
          </Attachments>
          <button
            className="draw-button ink-button"
            disabled={working || (!b.prompt.trim() && !dataFile)}
            onClick={create}
          >
            Draw
          </button>
        </MarginNote>
      )}
      {revision && (
        <>
          <div className="artifact-footer">
            <AutoTextarea
              className="artifact-words"
              aria-label="Caption"
              data-id={`caption-${b.id}`}
              placeholder="Caption"
              value={revision.output.caption}
              onChange={(e) => ctl.setCaption(b.id, e.currentTarget.value)}
              onFocus={() => ctl.selectBlock(b.id)}
            />
            <Versions b={b} ctl={ctl} />
            <ArtifactMenu b={b} ctl={ctl} />
            <div className="artifact-caption" title={sourceCaption(b)}>
              {sourceCaption(b)}
            </div>
          </div>
          {(ctl.magic.connected || !!marginInstruction(b)) && (
            <MarginNote className="artifact-margin" label="Artifact edit instructions">
              <AutoTextarea
                className="prose-input"
                aria-label="Edit instruction"
                data-id={`edit-${b.id}`}
                placeholder="What should change?"
                value={marginInstruction(b)}
                onFocus={() => ctl.selectBlock(b.id)}
                disabled={working}
                onChange={(e) => ctl.magic.setEdit(b.id, e.currentTarget.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault()
                    actOnMargin()
                  }
                }}
              />
              <div className="margin-actions">
                <button
                  className={`margin-send${unsent ? ' is-ready' : ''}`}
                  disabled={working || (unsent && !marginInstruction(b).trim())}
                  onClick={actOnMargin}
                >
                  {unsent ? 'Send to chat' : 'Open in chat'}
                </button>
              </div>
            </MarginNote>
          )}
        </>
      )}
      {(b.error || uploadError) && (
        <div className="magic-error" role="alert">
          {b.error || uploadError}
          {b.error && <button onClick={() => void ctl.magic.generate(b.id)}>Retry</button>}
        </div>
      )}
    </div>
  )
}
