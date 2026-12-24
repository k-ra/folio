import { useRef, type CSSProperties } from 'react'
import { MONO, SANS } from '../model/constants'
import type { Story, Style } from '../model/types'
import { fmtWhen } from '../model/util'
import InfoActions from '../portable/InfoActions'
import { essayHistory } from '../model/history'
import { useDismiss } from '../ui/useDismiss'

const mono: CSSProperties = {
  font: `400 10px ${MONO}`,
  letterSpacing: '1.5px',
}

interface Props {
  story: Story
  V: Style
  open: boolean
  toggle: () => void
  restore: (t: number) => void
}

export default function History({ story, V, open, toggle, restore }: Props) {
  const hist = essayHistory(story).reverse()
  const root = useRef<HTMLDivElement>(null)
  useDismiss(open, root, toggle)
  return (
    <div className="essay-history" ref={root}>
      <button
        onClick={toggle}
        title="History"
        aria-label="History"
        aria-expanded={open}
        aria-controls="story-history"
        className="rail-control hover-full"
        style={{
          borderRadius: '50%',
          border: '1px solid currentColor',
          font: `400 11px/1 ${MONO}`,
          opacity: open ? 1 : 0.5,
        }}
      >
        i
      </button>
      {open && (
        <div
          id="story-history"
          role="region"
          aria-label="Story history"
          className="quiet-popover"
          style={{
            position: 'absolute',
            left: 0,
            bottom: 34,
            width: 260,
            maxWidth: 'calc(100vw - var(--rail-left) - 24px)',
            boxSizing: 'border-box',
            maxHeight: '50vh',
            overflow: 'hidden',
            background: V.bg,
            color: V.ink,
            boxShadow: '0 24px 50px -24px rgba(0,0,0,.5)',
            padding: '16px 18px',
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            animation: 'fadein .2s ease both',
          }}
        >
          <div className="quiet-popover-scroll">
            <InfoActions story={story} />
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                ...mono,
                opacity: 0.5,
                marginBottom: 10,
              }}
            >
              <h2 style={{ font: 'inherit', margin: 0 }}>HISTORY</h2>
              <span>
                {hist.length} {hist.length === 1 ? 'VERSION' : 'VERSIONS'}
              </span>
            </div>
            {!hist.length && (
              <p style={{ font: `400 12px ${SANS}`, opacity: 0.5, margin: '0 0 4px' }}>
                No earlier versions yet. Writing changes will appear here.
              </p>
            )}
            {hist.map((v, i) => (
              <button
                key={v.t + ':' + i}
                onClick={() => restore(v.t)}
                title={`Restore ${v.label.toLowerCase()} version`}
                className="hover-row"
                style={{
                  display: 'grid',
                  gridTemplateColumns: '52px 1fr auto',
                  width: 'calc(100% + 12px)',
                  boxSizing: 'border-box',
                  gap: 12,
                  alignItems: 'baseline',
                  textAlign: 'left',
                  padding: '7px 6px',
                  margin: '0 -6px',
                  font: `400 12px ${SANS}`,
                  opacity: i === 0 ? 1 : 0.75,
                }}
              >
                <span style={{ font: `400 10px ${MONO}`, opacity: 0.6 }}>{fmtWhen(v.t)}</span>
                <span>{v.label}</span>
                <span style={{ font: `400 10px ${MONO}`, opacity: 0.5 }}>{v.words.toLocaleString()}w</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
