import type { ReactNode } from 'react'
import { FONTS, FONT_NAMES } from '../model/constants'
import type { FontName } from '../model/types'
import type { WriteCtl } from '../write/ctl'
import AutoTextarea from '../ui/AutoTextarea'
import { TITLES, titleLook } from '../model/title'
import { Segmented } from '../data/DataPanel'
import { Pick, Row, Slider, Strips } from './Fields'
import { GRAPHIC_STYLES } from './presets'
import ChoiceGrid from './ChoiceGrid'
import ImageChoices from './ImageChoices'
import GraphicStudy from './GraphicStudy'
import BackgroundChoices from './BackgroundChoices'
import ArtifactView from '../magic/ArtifactView'
import { IMAGE_MODELS, type ImageModel } from '../magic/models'

export type Category = 'type' | 'image' | 'graphics' | 'data' | 'page'

export default function StyleCategories({ category, ctl }: { category: Category; ctl: WriteCtl }) {
  const d = ctl.draft || ctl.S
  const fonts = FONT_NAMES.map((f) => <option key={f}>{f}</option>)
  return (
    <>
      {category === 'type' && (
        <>
          <ChoiceGrid
            label="Text styles"
            presentation="trio"
            choices={[
              { name: 'Folio', body: 'Instrument Sans', header: 'Instrument Sans' },
              { name: 'Editorial', body: 'Newsreader', header: 'Libre Caslon Text' },
              { name: 'Notebook', body: 'IBM Plex Mono', header: 'IBM Plex Mono' },
            ].map((p) => ({
              id: p.name,
              label: p.name,
              selected: d.bodyFont === p.body && d.headerFont === p.header,
              choose: () => ctl.setDraft({ bodyFont: p.body as FontName, headerFont: p.header as FontName }),
              sample: (
                <span className="type-study" style={{ fontFamily: FONTS[p.header as FontName] }}>
                  A line
                  <br />
                  becomes
                  <br />a story.
                </span>
              ),
            }))}
          />
          <div className="style-rows">
            <Row name="Title" tall>
              <Strips
                label="Title"
                value={d.title || 'plain'}
                options={TITLES.map((t) => ({
                  ...t,
                  look: {
                    ...titleLook({ ...d, title: t.id === 'plain' ? undefined : t.id }),
                    fontSize: { plain: 15, large: 20, italic: 18, heavy: 17 }[t.id],
                    lineHeight: 1.2,
                  },
                }))}
                choose={(title) => ctl.setDraft({ title: title === 'plain' ? undefined : title })}
              />
            </Row>
            <Row name="Headings">
              <Pick
                label="Heading font"
                value={d.headerFont}
                change={(font) => ctl.setDraft({ headerFont: font as FontName })}
              >
                {fonts}
              </Pick>
            </Row>
            <Row name="Words">
              <Pick
                label="Body font"
                value={d.bodyFont}
                change={(font) => ctl.setDraft({ bodyFont: font as FontName })}
              >
                {fonts}
              </Pick>
            </Row>
            <Slider
              name="Size"
              label="Type size"
              min={12}
              max={24}
              value={d.size}
              change={(size) => ctl.setDraft({ size })}
            />
            <Slider
              name="Space"
              label="Paragraph space"
              min={12}
              max={64}
              step={4}
              value={d.gap}
              change={(gap) => ctl.setDraft({ gap })}
            />
            <Row name="Links" tall>
              <Strips
                label="Links"
                value={d.linkStyle}
                options={[
                  {
                    id: 'underline',
                    name: 'Underline',
                    look: { textDecoration: 'underline', textUnderlineOffset: 3 },
                  },
                  { id: 'quiet', name: 'Quiet' },
                  {
                    id: 'highlight',
                    name: 'Highlight',
                    look: {
                      padding: '1px 4px',
                      marginLeft: -4,
                      background: 'color-mix(in srgb, currentColor 16%, transparent)',
                    },
                  },
                ]}
                choose={(linkStyle) => ctl.setDraft({ linkStyle })}
              />
            </Row>
          </div>
        </>
      )}
      {category === 'image' && (
        <>
          <ImageChoices style={d} change={ctl.setDraft} />
          <div className="style-rows">
            <Row name="Behind">
              <Segmented
                label="Image background"
                value={d.imageBackground === 'transparent' ? 'transparent' : 'opaque'}
                options={[
                  { id: 'opaque', name: 'Keep' },
                  { id: 'transparent', name: 'Cut out' },
                ]}
                choose={(imageBackground) => ctl.setDraft({ imageBackground })}
              />
            </Row>
            {ctl.magic.imagesConnected && (
              <Row name="Model">
                <Pick
                  label="Image model"
                  value={d.imageModel || 'default'}
                  change={(model) => ctl.setDraft({ imageModel: model as ImageModel })}
                >
                  {IMAGE_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Pick>
              </Row>
            )}
          </div>
          <Field name="In your words">
            <AutoTextarea
              aria-label="Image direction"
              placeholder="Fine ink, plenty of white space…"
              value={d.imageDirection}
              onChange={(e) => ctl.setDraft({ imageDirection: e.currentTarget.value })}
            />
          </Field>
        </>
      )}
      {category === 'graphics' && (
        <>
          <ChoiceGrid
            label="Graphic styles"
            choices={GRAPHIC_STYLES.map((p) => ({
              id: p.name,
              label: p.name,
              selected: d.graphicDirection === p.direction,
              choose: () =>
                ctl.setDraft({
                  strokeWidth: p.stroke,
                  graphicDirection: p.direction,
                  customStyles: { ...d.customStyles, graphics: undefined },
                }),
              sample: <GraphicStudy name={p.name} stroke={p.stroke} />,
            }))}
          />
          <div className="style-rows">
            <Slider
              name="Line"
              label="Stroke width"
              min={0.5}
              max={4}
              step={0.25}
              value={d.strokeWidth}
              change={(strokeWidth) => ctl.setDraft({ strokeWidth })}
            />
          </div>
          <Field name="In your words">
            <AutoTextarea
              aria-label="Graphics direction"
              placeholder="A spare diagram. Labels that explain just enough."
              value={d.graphicDirection}
              onChange={(e) =>
                ctl.setDraft({
                  graphicDirection: e.currentTarget.value,
                  customStyles: { ...d.customStyles, graphics: undefined },
                })
              }
            />
          </Field>
        </>
      )}
      {category === 'data' && (
        <>
          <ChoiceGrid
            label="Data styles"
            choices={(
              [
                { value: 'line', label: 'Lines' },
                { value: 'bar', label: 'Bars' },
                { value: 'area', label: 'Area' },
              ] as const
            ).map((p) => ({
              id: p.value,
              label: p.label,
              selected: !d.dataDirection && d.chartStyle === p.value,
              choose: () =>
                ctl.setDraft({
                  chartStyle: p.value,
                  dataDirection: '',
                  customStyles: { ...d.customStyles, data: undefined },
                }),
              sample: (
                <ArtifactView
                  compact
                  style={d}
                  output={{
                    kind: 'chart',
                    chartStyle: p.value,
                    caption: p.label,
                    xLabel: '',
                    yLabel: '',
                    points: [14, 30, 24, 48, 40, 62].map((value, i) => ({ label: String(i + 1), value })),
                  }}
                />
              ),
            }))}
          />
          <div className="style-rows">
            <Slider
              name="Line"
              label="Data stroke width"
              min={0.5}
              max={4}
              step={0.25}
              value={d.strokeWidth}
              change={(strokeWidth) => ctl.setDraft({ strokeWidth })}
            />
          </div>
        </>
      )}
      {category === 'page' && <BackgroundChoices ctl={ctl} />}
    </>
  )
}

function Field({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="control-field">
      <div className="eyebrow">{name}</div>
      {children}
    </div>
  )
}
