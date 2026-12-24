import { useState, type ReactNode } from 'react'
import type { MagicBlock } from '../model/types'
import type { WriteCtl } from '../write/ctl'
import { readAttachment } from './data'
import { marginInstruction } from './state'
import { generationMode } from './provider'
import { Segmented } from '../data/DataPanel'
import Menu, { MenuRow, MenuWords } from '../ui/Menu'

const WIDTHS = [
  { id: 'column', name: 'Column' },
  { id: 'full-bleed', name: 'Full bleed' },
] as const

export function WidthChoice({ b, ctl }: { b: MagicBlock; ctl: WriteCtl }) {
  return (
    <>
      <div className="width-choices" role="group" aria-label="Artifact width">
        {WIDTHS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            className="width-choice"
            aria-pressed={(b.layout || 'column') === id && !b.size?.width}
            onClick={() => ctl.magic.setLayout(b.id, id)}
          >
            <svg viewBox="0 0 96 58" fill="currentColor" aria-hidden="true">
              <path
                d="M28 9.5h40M28 14.5h28M28 44.5h40M28 49.5h34"
                stroke="currentColor"
                strokeOpacity=".3"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
              <rect
                className="visual"
                x={id === 'column' ? 27 : 0}
                y="20"
                width={id === 'column' ? 42 : 96}
                height="19"
                rx={id === 'column' ? 1.5 : 0}
              />
            </svg>
            {name}
          </button>
        ))}
      </div>
      {b.size && (
        <MenuRow icon="fit" onClick={() => ctl.magic.setSize(b.id)}>
          Automatic size
        </MenuRow>
      )}
    </>
  )
}

/** Who draws. With no AI connected there is nothing to choose, so nothing is asked. */
export function DrawnBy({ b, ctl }: { b: MagicBlock; ctl: WriteCtl }) {
  const available = b.mode === 'image' ? ctl.magic.imagesConnected : ctl.magic.connected
  const mode = generationMode(b.provider, ctl.magic.connected)
  if (!available && mode === 'preview') return null
  return (
    <Segmented
      label="Generation provider"
      value={mode}
      options={[
        { id: 'connected', name: 'Your AI', disabled: !available },
        { id: 'preview', name: 'Sample' },
      ]}
      choose={(provider) => ctl.magic.setProvider(b.id, provider)}
    />
  )
}

export function Attachments({ b, ctl, children }: { b: MagicBlock; ctl: WriteCtl; children?: ReactNode }) {
  const [error, setError] = useState('')
  return (
    <div className="magic-attachments">
      {b.attachments.map((a) => (
        <span key={a.id} className="attachment-chip">
          {a.kind === 'image' && <img src={a.content} alt="" />}
          {a.name}
          <button
            disabled={b.status === 'rendering'}
            aria-label={`Remove ${a.name}`}
            onClick={() => ctl.magic.detach(b.id, a.id)}
          >
            ×
          </button>
        </span>
      ))}
      <label className="attach-button">
        + {b.mode === 'data' ? 'Attach data' : 'Attach reference'}
        <input
          aria-label={`Attach files to ${b.mode} block`}
          type="file"
          accept={b.mode === 'data' ? '.csv,.tsv' : '.png,.jpg,.jpeg,.webp,.csv,.tsv'}
          multiple
          disabled={b.status === 'rendering'}
          onChange={async (e) => {
            const files = [...(e.currentTarget.files || [])]
            e.currentTarget.value = ''
            setError('')
            try {
              if (files.length + b.attachments.length > 4)
                throw new Error('Keep up to four attachments in a magic block.')
              ctl.magic.attach(b.id, await Promise.all(files.map(readAttachment)))
            } catch (error) {
              setError(error instanceof Error ? error.message : 'Could not read that file.')
            }
          }}
        />
      </label>
      {children}
      {error && <div role="alert">{error}</div>}
    </div>
  )
}

/** One dot for every version, beside what they change. */
export function VersionDots({
  versions,
  at,
  disabled,
  go,
  back = 'Undo edit',
  forward = 'Redo',
}: {
  versions: { id?: string; instruction?: string }[]
  at: number
  disabled: boolean
  go: (to: number) => void
  back?: string
  forward?: string
}) {
  return (
    <div className={`artifact-version${versions.length < 2 ? ' is-single' : ''}`}>
      <button aria-label={back} disabled={at < 1 || disabled} onClick={() => go(at - 1)}>
        ‹
      </button>
      <span className="version-dots" aria-hidden="true">
        {versions.map((r, i) => (
          <button
            key={r.id || i}
            tabIndex={-1}
            title={r.instruction || `Version ${i + 1}`}
            className={i === at ? 'is-current' : undefined}
            disabled={disabled || i === at}
            onClick={() => go(i)}
          />
        ))}
      </span>
      <button
        aria-label={forward}
        disabled={at >= versions.length - 1 || disabled}
        onClick={() => go(at + 1)}
      >
        ›
      </button>
      <span className="ai-accessible-help">
        VERSION {at + 1} / {versions.length}
      </span>
    </div>
  )
}

export function Versions({ b, ctl }: { b: MagicBlock; ctl: WriteCtl }) {
  return (
    <VersionDots
      versions={b.revisions}
      at={b.revision}
      disabled={b.status === 'rendering'}
      go={(to) => ctl.magic.restore(b.id, to)}
    />
  )
}

export default function ArtifactMenu({ b, ctl }: { b: MagicBlock; ctl: WriteCtl }) {
  const working = b.status === 'rendering'
  const drawn =
    b.revisions[b.revision]?.output.kind === 'chart' && b.attachments.some((a) => a.kind === 'data')
  const note = ctl.story.notes[b.id]
  return (
    <Menu label="Artifact settings" className="artifact-settings">
      {(close) => (
        <>
          <WidthChoice b={b} ctl={ctl} />
          {drawn && ctl.panel?.kind !== 'data' && (
            <MenuRow
              icon="data"
              onClick={() => {
                close()
                ctl.selectBlock(b.id)
                ctl.togglePanel('data')
              }}
            >
              Change the data
            </MenuRow>
          )}
          {b.mode === 'image' && (ctl.magic.imagesConnected || working) && (
            <MenuRow
              icon="cutout"
              disabled={working}
              title="Makes a transparent version. The one you have stays."
              onClick={() => {
                close()
                void ctl.magic.removeBackground(b.id)
              }}
            >
              Remove background
            </MenuRow>
          )}
          {b.prompt.trim() && (
            <MenuRow
              icon="again"
              disabled={working || !marginInstruction(b).trim()}
              onClick={() => {
                close()
                void ctl.magic.generate(b.id)
              }}
            >
              Draw again
            </MenuRow>
          )}
          {b.prompt.trim() && <MenuWords icon="words" name="First prompt" words={b.prompt} />}
          {note && <MenuWords icon="note" name="First note" words={note} />}
          <DrawnBy b={b} ctl={ctl} />
          <Attachments b={b} ctl={ctl} />
        </>
      )}
    </Menu>
  )
}
