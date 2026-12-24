import { useState, type CSSProperties } from 'react'
import type { Story, Style, FancyParams, ArtifactOutput, BlockSize } from '../model/types'
import { FONTS, MONO } from '../model/constants'
import { titleLook } from '../model/title'
import ArtifactView from '../magic/ArtifactView'
import { COLUMN } from '../magic/size'
import Backdrop from '../write/Backdrop'
import { fancyStyle } from '../fancy/contract'
import FormattedText from '../text/FormattedText'
import type { Formatting, TextMark } from '../text/formatting'

type ReadingBlock =
  | { id: string; type: 'text'; text: string }
  | { id: string; type: 'media'; src: string | null; text: string }
  | { id: string; type: 'padding'; h: number }
  | { id: string; type: 'fancy'; text: string; fancy: FancyParams }
  | {
      id: string
      type: 'artifact'
      output: ArtifactOutput
      style: Style
      fullBleed: boolean
      size?: BlockSize
    }
export interface Publication {
  title: string
  style: Style
  blocks: ReadingBlock[]
  notes: Record<string, string>
  sources: Story['sources']
  formatting?: Formatting
}

export default function PublishedStory({ story }: { story: Publication }) {
  const s = story.style
  return (
    <div
      style={{
        color: s.ink,
        background: s.backdrop === 'none' ? s.bg : undefined,
        minHeight: '100vh',
      }}
    >
      <Backdrop view={s} base={s} />
      <main
        className={`publication ${s.paper === 'card' ? 'paper' : ''}`}
        style={
          {
            '--paper': s.bg,
            '--gap': `${s.gap}px`,
            fontFamily: FONTS[s.bodyFont],
            fontSize: s.size,
          } as CSSProperties
        }
      >
        <h1 style={titleLook(s)}>
          <FormattedText text={story.title} marks={story.formatting?.title} />
        </h1>
        {story.blocks.map((b) => (
          <section
            key={b.id}
            className={
              b.type !== 'artifact'
                ? undefined
                : b.fullBleed
                  ? 'bleed'
                  : (b.size?.width || 0) > COLUMN
                    ? 'wide'
                    : undefined
            }
          >
            {b.type === 'text' ? (
              <p>
                <FormattedText text={b.text} marks={story.formatting?.[b.id]} />
              </p>
            ) : b.type === 'media' ? (
              <figure>
                {b.src && <img src={b.src} alt={b.text} />}
                <figcaption>
                  <FormattedText text={b.text} marks={story.formatting?.[b.id]} />
                </figcaption>
              </figure>
            ) : b.type === 'padding' ? (
              <div style={{ height: b.h }} />
            ) : b.type === 'fancy' ? (
              <Fancy text={b.text} marks={story.formatting?.[b.id]} params={b.fancy} style={s} />
            ) : (
              <figure>
                <div
                  className={b.size?.width && !b.fullBleed ? 'sized' : undefined}
                  style={
                    b.size?.width ? ({ '--made-width': `${b.size.width}px` } as CSSProperties) : undefined
                  }
                >
                  <ArtifactView output={b.output} style={b.style} fullBleed={b.fullBleed} size={b.size} />
                </div>
                {b.output.caption && <figcaption>{b.output.caption}</figcaption>}
              </figure>
            )}
            {story.notes[b.id] && (
              <aside className="publication-note">
                <FormattedText text={story.notes[b.id]} marks={story.formatting?.['n-' + b.id]} />
              </aside>
            )}
          </section>
        ))}
        {!!story.sources?.length && (
          <footer>
            {story.sources.map((source, i) => (
              <p key={i}>
                {/^https?:\/\//i.test(source.url) ? (
                  <a href={source.url} rel="noreferrer">
                    {source.label}
                  </a>
                ) : (
                  source.label
                )}
              </p>
            ))}
          </footer>
        )}
      </main>
    </div>
  )
}
function Fancy({
  text,
  marks,
  params,
  style,
}: {
  text: string
  marks?: TextMark[]
  params: FancyParams
  style: Style
}) {
  const f = fancyStyle(params),
    [paused, setPaused] = useState(false)
  return (
    <div
      className="fancy-surface"
      style={
        {
          fontFamily:
            f.font === 'body'
              ? FONTS[style.bodyFont]
              : f.font === 'header'
                ? FONTS[style.headerFont]
                : f.font === 'mono'
                  ? MONO
                  : FONTS[f.font],
          fontSize: f.size,
          fontWeight: f.weight,
          fontStyle: f.italic ? 'italic' : 'normal',
          lineHeight: f.lineHeight,
          textAlign: f.align,
          letterSpacing: f.ls,
          textTransform: f.transform,
          color: f.color,
          paddingBlock: f.pad,
          '--fancy-duration': `${f.duration}s`,
          '--fancy-direction': f.direction === 'right' ? 'reverse' : 'normal',
        } as CSSProperties
      }
    >
      <div className={`fancy-display fancy-${f.motion} ${paused ? 'is-paused' : ''}`}>
        <span className="fancy-motion-track">
          <span className="fancy-motion-copy">
            <FormattedText text={text} marks={marks} />
          </span>
          {f.motion === 'marquee' && (
            <span className="fancy-motion-copy" aria-hidden="true">
              <FormattedText text={text} marks={marks} />
            </span>
          )}
        </span>
      </div>
      {f.motion !== 'none' && (
        <button className="fancy-pause" onClick={() => setPaused(!paused)}>
          {paused ? 'Resume' : 'Pause'}
        </button>
      )}
    </div>
  )
}
