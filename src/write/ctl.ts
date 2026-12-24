import type { KeyboardEvent, MouseEvent } from 'react'
import type {
  Attachment,
  Block,
  BlockType,
  ChartOutput,
  ChatFocus,
  Panel,
  MagicMode,
  Story,
  Style,
} from '../model/types'
import type { MagicCtl } from '../magic/useMagic'
import type { FancyCtl } from '../fancy/useFancy'
import type { TextMark } from '../text/formatting'

/** Everything the block renderer and panel need from the writing page. */
export interface WriteCtl {
  story: Story
  /** The style being shown. Style changes save as they are made. */
  V: Style
  /** The applied style. */
  S: Style
  files: string[]
  lineH: number

  sel: string | null
  blockHover: string | null
  picker: string | null
  panel: Panel | null
  draft: Style | null
  /** The style as it was when the panel opened; null while nothing has changed. */
  styleBefore: Style | null
  chatInput: string
  chatFocus: ChatFocus | null
  busy: boolean
  chatError: string
  magic: MagicCtl
  fancy: FancyCtl

  setSel: (id: string | null) => void
  hoverBlock: (id: string | null) => void
  selectBlock: (id: string) => void
  focusBlock: (id: string) => void
  selText: (id: string, quote: string) => void
  togglePicker: (id: string) => void
  pickType: (id: string, t: Exclude<BlockType, 'text' | 'graphic'>, mode?: MagicMode) => void
  setBlockText: (id: string, v: string, marks?: TextMark[]) => void
  setBlockPrompt: (id: string, v: string) => void
  blockKey: (e: KeyboardEvent<HTMLTextAreaElement>, id: string) => void
  openArtifactChat: (id: string) => void
  pickMedia: (id: string, file: File) => void
  deleteBlock: (id: string) => void
  padDown: (e: MouseEvent, id: string, block: Extract<Block, { type: 'padding' }>) => void
  addNote: (id: string) => void
  setNote: (id: string, v: string, marks?: TextMark[]) => void
  noteBlur: (id: string) => void
  leaveNote: (bid: string) => void

  /** Data drawer. Files stay with the story; a chart keeps its own copy of the file it draws. */
  addFiles: (files: File[]) => Promise<Attachment[]>
  addTable: (text: string) => Attachment
  removeFile: (file: Attachment) => void
  placeChart: (file: Attachment, output: ChartOutput) => void
  redrawChart: (id: string, file: Attachment, output: ChartOutput) => void
  /** The first chart in a block that was still a prompt. */
  drawChart: (id: string, file: Attachment, output: ChartOutput) => void
  askForChart: (file: Attachment, text: string) => void
  setCaption: (id: string, caption: string) => void

  togglePanel: (kind: 'data' | 'style' | 'chat') => void
  closePanel: () => void
  setDraft: (patch: Partial<Style>) => void
  /** Shows a style on the page without saving it; null puts the story's own back. */
  tryOn: (style: Style | null) => void
  pickBackdropImage: (file: File) => void
  resetStyle: () => void
  openStyle: (category: string) => void
  savePreset: (name: string) => void
  setChatInput: (v: string) => void
  setChatSettings: (settings: NonNullable<Story['chatSettings']>) => void
  sendChat: () => void
  clearFocus: () => void
}
