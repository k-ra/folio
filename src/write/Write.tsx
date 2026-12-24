import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import type { AI } from '../ai'
import { connectedChat } from '../ai/connected'
import AIConnection from '../ai/AIConnection'
import { DEFAULT_FILES, DEF_STYLE, FONTS, MONO, SANS } from '../model/constants'
import type { StoryUpdater } from '../model/store'
import type {
  Attachment,
  Block,
  BlockType,
  MagicMode,
  ChartOutput,
  ChatFocus,
  MagicBlock,
  Panel as PanelT,
  Story,
  Style,
} from '../model/types'
import { textBlock as T, wordCount } from '../model/util'
import AutoTextarea from '../ui/AutoTextarea'
import Backdrop from './Backdrop'
import Blocks from './Blocks'
import StorySources from './StorySources'
import type { WriteCtl } from './ctl'
import { focusLabel } from './focus'
import { chatTarget, isChatPanel } from './chatTarget'
import History from './History'
import Panel from './Panel'
import { titleLook } from '../model/title'
import '../ui/ground.css'
import { useMagic } from '../magic/useMagic'
import { newMagicBlock } from '../magic/state'
import { migrateStory } from '../model/migrate'
import { newId } from '../model/util'
import { useFancy } from '../fancy/useFancy'
import { mergeParagraph } from '../model/paragraphs'
import FullscreenButton from '../ui/FullscreenButton'
import PanelResize, { DEFAULT_PANEL_WIDTH } from './PanelResize'
import EssaySelection from './EssaySelection'
import { storyText } from '../portable/backup'
import { withFormatting, sliceMarks, type TextMark } from '../text/formatting'
import { ClipSelection, useIndexStudy } from './IndexStudy'
import { offlineChatReply } from '../model/samples/chatPlayground'
import { readAttachment } from '../magic/data'
import { validateAttachments } from '../magic/limits'
import { fileInUse, readTable, storyFiles } from '../data/table'
import { sameStyle } from '../style/presets'
import { PANEL_MS, stillness, useGlide } from '../ui/motion'

interface Props {
  story: Story
  isNew: boolean
  ai: AI
  upStory: (fn: StoryUpdater, why?: string) => void
  upBlock: (bid: string, fn: (b: Block) => Block, why?: string) => void
  goHome: () => void
  saveError: string
  saving?: boolean
  cloudStatus?: string
}

const mono: CSSProperties = {
  font: `400 10px ${MONO}`,
  letterSpacing: '1.5px',
}

export default function Write({
  story,
  isNew,
  ai,
  upStory,
  upBlock,
  goHome,
  saveError,
  saving,
  cloudStatus,
}: Props) {
  const indexStudy = useIndexStudy(
    story,
    upStory,
    saveError ? 'Local save failed' : saving ? 'Saving locally…' : cloudStatus || 'Saved locally',
  )
  const [panel, setPanel] = useState<PanelT | null>(
    story.chatSettings?.offlineSample ? { kind: 'chat' } : null,
  )
  const [panelWidth, setPanelWidth] = useState(DEFAULT_PANEL_WIDTH)
  const [viewportWidth, setViewportWidth] = useState(() => window.innerWidth)
  useEffect(() => {
    const resize = () => setViewportWidth(window.innerWidth)
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  const canSplitIndex = viewportWidth > 1100
  const indexBeside = panel?.kind === 'chat' && indexStudy.beside && canSplitIndex
  const indexWidth = Math.min(320, Math.max(260, viewportWidth * 0.22))
  // Reserve a readable essay; resizing chat cannot push its rail or text offscreen.
  const chatLimit = indexBeside ? Math.min(720, viewportWidth - indexWidth - 480) : undefined
  const chatWidth = chatLimit === undefined ? panelWidth : Math.min(panelWidth, chatLimit)
  const pasting = useRef(false)
  const editLabel = () => {
    const pasted = pasting.current
    pasting.current = false
    return pasted ? 'Pasted' : undefined
  }
  const [styleBefore, setStyleBefore] = useState<Style | null>(null)
  // Keep unsent drafts with their conversations when selection changes the target.
  const [chatDrafts, setChatDrafts] = useState<Record<string, string>>({})
  const chatKey = panel?.kind === 'block' ? panel.id : panel?.kind || 'chat'
  const chatInput = chatDrafts[chatKey] || ''
  const setChatInput = (text: string) => setChatDrafts((d) => ({ ...d, [chatKey]: text }))
  const [sel, setSel] = useState<string | null>(null)
  const [blockHover, setBlockHover] = useState<string | null>(null)
  const [picker, setPicker] = useState<string | null>(null)
  const [focusId, setFocusId] = useState<string | null>(isNew ? 'title' : null)
  const [chatFocus, setChatFocus] = useState<ChatFocus | null>(null)
  const [orbsHov, setOrbsHov] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [chatError, setChatError] = useState('')
  const chatRequest = useRef<AbortController | null>(null)
  useEffect(() => () => chatRequest.current?.abort(), [])
  const drag = useRef<{ id: string; y: number; h: number } | null>(null)
  const storyRef = useRef(story)
  const caret = useRef<number | null>(null)
  const mergeUndo = useRef<{ before: Story; after: Story; id: string }[]>([])
  storyRef.current = story

  // A stable object: open style conversations compare it to notice real changes.
  const S: Style = useMemo(() => ({ ...DEF_STYLE, ...story.style }), [story.style])
  /** A theme the page is trying on while the pointer rests on it. It is only drawn, never saved. */
  const [trying, tryOn] = useState<Style | null>(null)
  const V = trying && panel?.kind === 'style' ? trying : S
  const draft = panel?.kind === 'style' ? S : null
  const glide = useGlide('.essay-content [data-block-id]')
  /** Finished visuals change height, so the writing around them moves with them. */
  const upArtifact = (fn: StoryUpdater, why?: string) => {
    if (why) glide()
    upStory(fn, why)
  }
  const magic = useMagic(story, S, upArtifact, (id) => openArtifactChat(id))
  const fancy = useFancy(story, S, upArtifact, (id) => openArtifactChat(id))
  const files = story.files || DEFAULT_FILES
  const card = V.paper === 'card'
  const bdOn = V.backdrop !== 'none'
  const lineH = Math.round(V.size * 1.75)
  const panelOpen = !!panel
  // Keep the closing drawer drawn while it slides away, then let it go.
  const [leaving, setLeaving] = useState<PanelT | null>(null)
  useEffect(() => {
    if (panel) {
      setLeaving(panel)
      return
    }
    const timer = setTimeout(() => setLeaving(null), stillness() ? 0 : PANEL_MS)
    return () => clearTimeout(timer)
  }, [panel])
  const drawn = panel || leaving
  const drawnKind = isChatPanel(drawn) ? 'chat' : drawn?.kind

  useEffect(() => {
    document.body.style.background = V.bg
  }, [V.bg])

  // Focus requests: after the render that creates a textarea, put the caret at its end.
  useLayoutEffect(() => {
    if (!focusId) return
    const el = document.querySelector<HTMLTextAreaElement>(`[data-folio-input][data-id="${focusId}"]`)
    if (el) {
      el.focus()
      const pos = caret.current ?? el.value.length
      el.setSelectionRange(pos, pos)
      caret.current = null
    }
    setFocusId(null)
  }, [focusId, story.blocks])

  // Padding drag
  useEffect(() => {
    const onMove = (e: globalThis.MouseEvent) => {
      const d = drag.current
      if (!d) return
      const h = Math.max(8, Math.round((d.h + e.clientY - d.y) / 4) * 4)
      upBlock(d.id, (x) => (x.type === 'padding' ? { ...x, h } : x))
    }
    const onUp = () => {
      drag.current = null
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
  }, [upBlock])

  // ---- panels
  const togglePanel = (kind: 'data' | 'style' | 'chat') => {
    const same = kind === 'chat' ? isChatPanel(panel) : panel?.kind === kind
    if (!same) setPanelWidth(DEFAULT_PANEL_WIDTH)
    if (kind === 'style' && !same) setStyleBefore(S)
    setPanel(same ? null : kind === 'chat' ? chatTarget(storyRef.current, chatFocus?.id) : { kind })
  }
  const openStyle = (category: string) => {
    if (panel?.kind !== 'style') {
      setPanelWidth(DEFAULT_PANEL_WIDTH)
      setStyleBefore(S)
    }
    setPanel({ kind: 'style', category })
  }
  /** Style saves as it changes. Changes close together share one entry in the story's history. */
  const setDraft = (patch: Partial<Style>) =>
    upStory((s) => ({ ...s, style: { ...DEF_STYLE, ...s.style, ...patch } }))
  const pickBackdropImage = (f: File) => {
    const rd = new FileReader()
    rd.onload = () => setDraft({ backdrop: 'image', backdropSrc: String(rd.result), paper: 'card' })
    rd.readAsDataURL(f)
  }
  const resetStyle = () => {
    if (styleBefore) upStory((s) => ({ ...s, style: styleBefore }), 'Restyled')
  }
  const savePreset = (name: string) =>
    upStory(
      (s) => ({
        ...s,
        presets: [...(s.presets || []), { id: newId(), name, style: { ...S } }],
      }),
      'Preset saved',
    )

  const pushMsg = (key: string, me: boolean, text: string, focus?: string | null) =>
    upStory((s) => ({
      ...s,
      chats: {
        ...s.chats,
        [key]: [...(s.chats[key] || []), { me, text, focus: focus || null }],
      },
    }))

  const sendChat = async () => {
    const text = chatInput.trim()
    if (!text || !panel || busy) return
    if (panel.kind === 'block') {
      const block = storyRef.current.blocks.find((b) => b.id === panel.id)
      if (block?.type === 'magic') {
        if (block.status === 'rendering') return
        setChatInput('')
        await magic.generate(block.id, text)
        return
      }
      if (block?.type === 'fancy') {
        if (block.status === 'rendering') return
        setChatInput('')
        await fancy.generate(block.id, text)
        return
      }
    }
    const key = panel.kind === 'block' ? panel.id : panel.kind
    const fl = panel.kind === 'chat' && chatFocus ? focusLabel(story, chatFocus) : null
    const focusStr = fl ? fl.kind + (fl.quote ? ' · “' + fl.quote + '”' : '') : null
    pushMsg(key, true, text, focusStr)
    setChatInput('')
    setBusy(true)
    setChatError('')
    if (panel.kind === 'chat' && story.chatSettings?.offlineSample) {
      pushMsg(key, false, offlineChatReply((story.chats.chat || []).filter((m) => m.me).length))
      setBusy(false)
      return
    }
    const controller = new AbortController()
    chatRequest.current = controller
    try {
      let reply = ''
      if (panel.kind === 'chat' && story.chatSettings?.browsing && !magic.connected)
        throw new Error('Connect an OpenAI API key in AI settings to browse the web.')
      if (panel.kind === 'style') {
        const res = await ai.restyle(text, S)
        setDraft(res.patch)
        reply = res.explanation
      } else if (magic.connected) {
        reply = await connectedChat(
          story.chats[key] || [],
          text,
          fl,
          panel.kind === 'chat' ? story : { ...story, chatSettings: undefined },
          controller.signal,
        )
      } else if (panel.kind === 'data') {
        reply = await ai.dataReply(text, files)
      } else {
        reply = await ai.chat(story.chats.chat || [], text, fl, story)
      }
      pushMsg(key, false, reply)
    } catch (error) {
      if (!controller.signal.aborted) {
        setChatError(error instanceof Error ? error.message : 'Chat could not finish. Please retry.')
        setChatDrafts((d) => ({ ...d, [key]: d[key] || text }))
      }
    } finally {
      setBusy(false)
    }
  }

  // ---- blocks
  const setTitle = (v: string, marks: TextMark[] = []) =>
    upStory(
      (s) => ({
        ...s,
        title: v,
        formatting: withFormatting(s.formatting, 'title', v, marks),
      }),
      editLabel(),
    )
  const setBlockText = (bid: string, v: string, marks: TextMark[] = []) => {
    const block = storyRef.current.blocks.find((b) => b.id === bid)
    if (block?.type === 'fancy' && block.status === 'rendering') fancy.cancel(bid)
    upStory(
      (s) => ({
        ...s,
        blocks: s.blocks.map((x) => (x.id === bid && 'text' in x ? { ...x, text: v } : x)),
        formatting: withFormatting(s.formatting, bid, v, marks),
      }),
      editLabel(),
    )
    if (picker === bid && v) setPicker(null)
  }
  const setBlockPrompt = (bid: string, v: string) =>
    upBlock(bid, (x) => ('prompt' in x ? { ...x, prompt: v } : x))
  const focusBlock = (bid: string) => {
    setSel(bid)
    setChatFocus({ id: bid })
    setPanel((p) => (isChatPanel(p) ? chatTarget(storyRef.current, bid) : p))
  }
  const selectBlock = (bid: string) => {
    if (sel !== bid) {
      setPicker(null)
      focusBlock(bid)
    } else {
      // A selected prompt may just have become a finished artifact.
      setPanel((p) => (isChatPanel(p) ? chatTarget(storyRef.current, bid) : p))
    }
  }
  const selText = (bid: string, quote: string) => {
    setChatFocus((f) => (quote ? { id: bid, quote } : f && f.id === bid && f.quote ? null : f))
  }
  const togglePicker = (bid: string) => {
    setPicker((p) => (p === bid ? null : bid))
    setSel(bid)
  }
  const pickType = (bid: string, t: Exclude<BlockType, 'text' | 'graphic'>, mode?: MagicMode) => {
    glide()
    upStory((s) => {
      const blocks = s.blocks.map((x): Block => {
        if (x.id !== bid) return x
        if (t === 'magic') return newMagicBlock(x.id, mode)
        if (t === 'fancy')
          return {
            id: x.id,
            type: 'fancy',
            text: '',
            prompt: '',
            fancy: {
              size: 30,
              align: 'center',
              font: 'header',
              italic: false,
              pad: 30,
              ls: 0,
            },
          }
        if (t === 'media') return { id: x.id, type: 'media', src: null, text: '' }
        return { id: x.id, type: 'padding', h: 120 }
      })
      const i = blocks.findIndex((x) => x.id === bid)
      if (i === blocks.length - 1) blocks.push(T(''))
      return { ...s, blocks }
    })
    setPicker(null)
    setSel(bid)
    setFocusId(bid)
  }
  const blockKey = (e: KeyboardEvent<HTMLTextAreaElement>, bid: string) => {
    const s = storyRef.current
    const i = s.blocks.findIndex((x) => x.id === bid)
    const blk = s.blocks[i]
    if (!blk) return
    const el = e.currentTarget
    if (e.nativeEvent.isComposing) return
    if (e.key === 'Escape' && picker) {
      e.preventDefault()
      setPicker(null)
      return
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && mergeUndo.current.length) {
      const undo = mergeUndo.current[mergeUndo.current.length - 1]
      if (
        JSON.stringify(s.blocks) === JSON.stringify(undo.after.blocks) &&
        JSON.stringify(s.notes) === JSON.stringify(undo.after.notes) &&
        JSON.stringify(s.chats) === JSON.stringify(undo.after.chats) &&
        JSON.stringify(s.formatting) === JSON.stringify(undo.after.formatting)
      ) {
        e.preventDefault()
        upStory(
          (st) => ({
            ...st,
            blocks: undo.before.blocks,
            notes: undo.before.notes,
            chats: undo.before.chats,
            formatting: undo.before.formatting,
          }),
          'Merge undone',
        )
        caret.current = 0
        setFocusId(undo.id)
        setSel(undo.id)
        mergeUndo.current.pop()
        return
      }
    }
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      const pos = el.selectionStart
      const before = el.value.slice(0, pos)
      const end = el.selectionEnd
      const after = el.value.slice(end)
      const nb = T(after)
      upStory((st) => {
        const blocks = [...st.blocks]
        blocks[i] = 'text' in blk ? { ...blk, text: before } : blk
        blocks.splice(i + 1, 0, nb)
        const marks = st.formatting?.[bid]
        const formatting = withFormatting(
          withFormatting(st.formatting, bid, before, sliceMarks(marks, 0, pos)),
          nb.id,
          after,
          sliceMarks(marks, end, el.value.length),
        )
        return { ...st, blocks, formatting }
      })
      setFocusId(nb.id)
      setSel(nb.id)
      setPicker(null)
    } else if (
      e.key === 'Backspace' &&
      el.selectionStart === 0 &&
      el.selectionEnd === 0 &&
      blk.type === 'text'
    ) {
      const merged = mergeParagraph(s, bid)
      if (!merged) return
      e.preventDefault()
      mergeUndo.current.push({ before: s, after: merged.story, id: bid })
      upStory(() => merged.story, 'Paragraphs merged')
      caret.current = merged.caret
      setFocusId(merged.target)
      setSel(merged.target)
      setPicker(null)
    } else if (e.key === 'ArrowUp' && el.selectionStart === 0) {
      const p = s.blocks[i - 1]
      if (!p) {
        e.preventDefault()
        setFocusId('title')
      } else if (p.type === 'text' || p.type === 'fancy') {
        e.preventDefault()
        setFocusId(p.id)
        setSel(p.id)
      }
    } else if (e.key === 'ArrowDown' && el.selectionStart === el.value.length && i < s.blocks.length - 1) {
      const n = s.blocks[i + 1]
      if (n.type === 'text' || n.type === 'fancy') {
        e.preventDefault()
        setFocusId(n.id)
        setSel(n.id)
      }
    }
  }
  /** Enter leaves the title for the story; Shift+Enter still breaks a long title. */
  const titleKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return
    const el = e.currentTarget
    const leaving =
      (e.key === 'Enter' && !e.shiftKey) || (e.key === 'ArrowDown' && el.selectionStart === el.value.length)
    if (!leaving) return
    e.preventDefault()
    const first = storyRef.current.blocks[0]
    caret.current = 0
    if (first?.type === 'text' || first?.type === 'fancy') {
      setFocusId(first.id)
      setSel(first.id)
    } else if (e.key === 'Enter') {
      const opening = T('')
      upStory((s) => ({ ...s, blocks: [opening, ...s.blocks] }))
      setFocusId(opening.id)
      setSel(opening.id)
    }
  }
  /** Pressing the empty page under the last line picks the writing back up. */
  const continueBelow = (e: MouseEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget) return
    const last = storyRef.current.blocks[storyRef.current.blocks.length - 1]
    if (!last) return
    const row = e.currentTarget.querySelector(`[data-block-id="${last.id}"]`)
    if (!row || e.clientY <= row.getBoundingClientRect().bottom) return
    if (last.type === 'text') {
      setFocusId(last.id)
      setSel(last.id)
      return
    }
    const next = T('')
    upStory((s) => ({ ...s, blocks: [...s.blocks, next] }))
    setFocusId(next.id)
    setSel(next.id)
  }
  const openArtifactChat = (bid: string) => {
    if (!isChatPanel(panel)) setPanelWidth(DEFAULT_PANEL_WIDTH)
    setSel(bid)
    setChatFocus({ id: bid })
    setPanel({ kind: 'block', id: bid })
    setFocusId('chat')
  }
  const clearFocus = () => {
    setSel(null)
    setChatFocus(null)
    setPanel((p) => (isChatPanel(p) ? { kind: 'chat' } : p))
  }
  const pickMedia = (bid: string, f: File) => {
    const rd = new FileReader()
    rd.onload = () => upBlock(bid, (x) => (x.type === 'media' ? { ...x, src: String(rd.result) } : x))
    rd.readAsDataURL(f)
  }
  const deleteBlock = (bid: string) => {
    magic.cancel(bid)
    fancy.cancel(bid)
    glide()
    upStory((s) => {
      const blocks = s.blocks.filter((x) => x.id !== bid)
      const formatting = withFormatting(withFormatting(s.formatting, bid, '', []), 'n-' + bid, '', [])
      return { ...s, blocks: blocks.length ? blocks : [T('')], formatting }
    })
    setSel(null)
    setChatFocus((f) => (f?.id === bid ? null : f))
    setPanel((p) => (p && p.kind === 'block' && p.id === bid ? null : p))
  }
  const padDown = (e: MouseEvent, bid: string, blk: Extract<Block, { type: 'padding' }>) => {
    e.preventDefault()
    e.stopPropagation()
    drag.current = { id: bid, y: e.clientY, h: blk.h }
    setSel(bid)
  }
  const addNote = (bid: string) => {
    upStory((s) => ({ ...s, notes: { ...s.notes, [bid]: '' } }))
    setFocusId('n-' + bid)
  }
  const setNote = (bid: string, v: string, marks: TextMark[] = []) =>
    upStory(
      (s) => ({
        ...s,
        notes: { ...s.notes, [bid]: v },
        formatting: withFormatting(s.formatting, 'n-' + bid, v, marks),
      }),
      editLabel(),
    )
  /** Finishing a note hands the caret back to the line it belongs to. */
  const leaveNote = (bid: string) => {
    const block = storyRef.current.blocks.find((b) => b.id === bid)
    if (block?.type === 'text') setFocusId(bid)
    else (document.activeElement as HTMLElement | null)?.blur()
  }
  const noteBlur = (bid: string) => {
    if ((storyRef.current.notes[bid] || '').trim()) return
    upStory((s) => {
      const n = { ...s.notes }
      delete n[bid]
      return {
        ...s,
        notes: n,
        formatting: withFormatting(s.formatting, 'n-' + bid, '', []),
      }
    })
  }
  // ---- data
  const keepFiles = (files: Attachment[]) => {
    const held = storyFiles(storyRef.current)
    const fresh = files.filter((f) => !held.some((h) => h.name === f.name && h.content === f.content))
    if (fresh.length) upStory((s) => ({ ...s, datasets: [...(s.datasets || []), ...fresh] }))
    return files.map((f) => held.find((h) => h.name === f.name && h.content === f.content) || f)
  }
  const addFiles = async (files: File[]) => {
    const read = await Promise.all(files.map(readAttachment))
    if (read.some((f) => f.kind !== 'data')) throw new Error('Data takes CSV or TSV files.')
    read.forEach((f) => validateAttachments([f]))
    read.forEach(readTable) // A file that cannot be read is refused before it joins the story.
    return keepFiles(read)
  }
  const addTable = (text: string) => {
    const file: Attachment = { id: crypto.randomUUID(), name: 'Pasted table', kind: 'data', content: text }
    validateAttachments([file])
    readTable(file)
    return keepFiles([file])[0]
  }
  const removeFile = (file: Attachment) => {
    if (fileInUse(storyRef.current, file)) return
    upStory((s) => ({ ...s, datasets: (s.datasets || []).filter((f) => f.id !== file.id) }))
  }
  /** New visuals land where the writer is: on the empty line, or after the chosen block. */
  const placeBlock = (block: MagicBlock, why?: string) => {
    glide()
    const at = chatFocus?.id || sel
    upStory((s) => {
      const blocks = [...s.blocks]
      let i = blocks.findIndex((b) => b.id === at)
      if (i < 0) i = blocks.length - 1
      const here = blocks[i]
      if (here?.type === 'text' && !here.text && s.notes[here.id] === undefined) blocks.splice(i, 1, block)
      else blocks.splice(++i, 0, block)
      if (i === blocks.length - 1) blocks.push(T(''))
      return { ...s, blocks }
    }, why)
    setSel(block.id)
    setChatFocus({ id: block.id })
    setPicker(null)
    requestAnimationFrame(() =>
      document
        .querySelector(`[data-block-id="${block.id}"]`)
        ?.scrollIntoView?.({ block: 'nearest', behavior: stillness() ? 'auto' : 'smooth' }),
    )
  }
  const drawChart = (bid: string, file: Attachment, output: ChartOutput) => {
    glide()
    upBlock(
      bid,
      (b) =>
        b.type === 'magic'
          ? {
              ...b,
              status: 'done',
              error: undefined,
              revision: 0,
              revisions: [
                {
                  id: newId(),
                  instruction: '',
                  output,
                  style: S,
                  provider: 'preview',
                  sourceNames: [file.name],
                },
              ],
            }
          : b,
      'Chart added',
    )
    setSel(bid)
    setChatFocus({ id: bid })
    if (panel?.kind !== 'data') setPanelWidth(DEFAULT_PANEL_WIDTH)
    setPanel({ kind: 'data' })
  }
  const placeChart = (file: Attachment, output: ChartOutput) =>
    placeBlock(
      {
        ...newMagicBlock(newId()),
        mode: 'data',
        status: 'done',
        attachments: [file],
        revision: 0,
        revisions: [
          { id: newId(), instruction: '', output, style: S, provider: 'preview', sourceNames: [file.name] },
        ],
      },
      'Chart added',
    )
  /** Choosing columns redraws the same version; only edits by prompt add new ones. */
  const redrawChart = (bid: string, file: Attachment, output: ChartOutput) =>
    upBlock(
      bid,
      (b) =>
        b.type === 'magic' && b.revisions[b.revision]
          ? {
              ...b,
              attachments: [file, ...b.attachments.filter((a) => a.kind !== 'data')],
              revisions: b.revisions.map((r, i) =>
                i === b.revision ? { ...r, output, sourceNames: [file.name] } : r,
              ),
            }
          : b,
      'Chart',
    )
  const askForChart = (file: Attachment, text: string) => {
    const block: MagicBlock = {
      ...newMagicBlock(newId()),
      mode: 'data',
      prompt: text,
      provider: 'connected',
      attachments: [file],
    }
    placeBlock(block, 'Chart added')
    setAsking(block.id)
  }
  // Generation reads the saved story, so it starts once the new block is part of it.
  const [asking, setAsking] = useState<string | null>(null)
  useEffect(() => {
    if (!asking || !story.blocks.some((b) => b.id === asking)) return
    setAsking(null)
    void magic.generate(asking)
  }, [asking, story.blocks])
  const setCaption = (bid: string, caption: string) =>
    upBlock(
      bid,
      (b) =>
        b.type === 'magic'
          ? {
              ...b,
              revisions: b.revisions.map((r, i) =>
                i === b.revision ? { ...r, output: { ...r.output, caption } } : r,
              ),
            }
          : b,
      'Caption',
    )
  /** A data file dropped anywhere on the page opens beside it. */
  const dropData = (e: DragEvent<HTMLDivElement>) => {
    const files = [...e.dataTransfer.files].filter((f) => /\.(csv|tsv)$/i.test(f.name))
    if (e.defaultPrevented || !files.length) return
    e.preventDefault()
    void addFiles(files).then(
      () => setPanel({ kind: 'data' }),
      () => setPanel({ kind: 'data' }),
    )
  }
  const restoreVersion = (t: number) => {
    glide()
    magic.cancelAll()
    fancy.cancelAll()
    upStory((s) => {
      const v = (s.history || []).find((x) => x.t === t)
      if (!v) return s
      const snapshot = JSON.parse(v.snap)
      return migrateStory({
        ...s,
        ...snapshot,
        chats: s.chats,
        formatting: snapshot.formatting,
      })
    }, 'Restored')
    setHistoryOpen(false)
  }

  const ctl: WriteCtl = {
    story,
    V,
    S,
    tryOn,
    files,
    lineH,
    sel,
    blockHover,
    picker,
    panel,
    draft,
    styleBefore: styleBefore && !sameStyle(styleBefore, S) ? styleBefore : null,
    chatInput,
    chatFocus,
    busy,
    chatError,
    magic,
    fancy,
    setSel,
    hoverBlock: setBlockHover,
    selectBlock,
    focusBlock,
    selText,
    togglePicker,
    pickType,
    setBlockText,
    setBlockPrompt,
    blockKey,
    openArtifactChat,
    pickMedia,
    deleteBlock,
    padDown,
    addNote,
    setNote,
    noteBlur,
    leaveNote,
    togglePanel,
    closePanel: () => setPanel(null),
    setDraft,
    pickBackdropImage,
    resetStyle,
    openStyle,
    addFiles,
    addTable,
    removeFile,
    placeChart,
    redrawChart,
    drawChart,
    askForChart,
    setCaption,
    savePreset,
    setChatInput,
    setChatSettings: (chatSettings) => upStory((s) => ({ ...s, chatSettings })),
    sendChat,
    clearFocus,
  }

  // Everything saves by itself, so the header only speaks up when something needs the writer.
  const saveTrouble = !!saveError || cloudStatus === 'CLOUD ERROR' || cloudStatus === 'CLOUD CONFLICT'

  const orb = (kind: 'data' | 'style' | 'chat', bg: string) => {
    const on = kind === 'chat' ? isChatPanel(panel) : panel?.kind === kind
    return (
      <button
        key={kind}
        aria-label={`Open ${kind}`}
        aria-pressed={on}
        title={
          kind === 'chat' && chatTarget(story, chatFocus?.id).kind === 'block'
            ? 'Chat about this block'
            : undefined
        }
        onClick={() => togglePanel(kind)}
        className="hover-full"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          height: 20,
          alignSelf: 'flex-start',
          opacity: on ? 1 : 0.6,
        }}
      >
        <span
          className="rail-control"
          style={{
            borderRadius: '50%',
            border: '1px solid currentColor',
            background: on ? 'currentColor' : bg,
            transition: 'background .2s',
            flex: 'none',
          }}
        />
        <span
          style={{
            ...mono,
            opacity: orbsHov ? 0.7 : 0,
            transition: 'opacity .2s',
          }}
        >
          {kind.toUpperCase()}
        </span>
      </button>
    )
  }

  return (
    <div
      className={`writing-page ${panelOpen ? 'panel-open' : ''} ${indexBeside ? 'index-workspace' : ''}`}
      onPasteCapture={() => {
        pasting.current = true
        setTimeout(() => {
          pasting.current = false
        }, 0)
      }}
      style={
        {
          minHeight: '100vh',
          display: 'flex',
          background: bdOn ? 'transparent' : 'var(--paper)',
          color: V.ink,
          transition: '--paper .5s, --ink .5s, --page-paper .5s, --page-ink .5s, color .5s',
          position: 'relative',
          '--paper': V.bg,
          '--ink': V.ink,
          '--page-paper': S.bg,
          '--page-ink': S.ink,
          '--words': FONTS[V.bodyFont],
        } as CSSProperties
      }
    >
      <Backdrop view={V} base={V} />

      <div
        className="panel-slot"
        aria-hidden={!panelOpen}
        style={
          {
            width: panelOpen ? `min(${chatWidth + (indexBeside ? indexWidth : 0)}px, 94vw)` : 0,
            '--panel-width': `${panelWidth}px`,
            '--chat-width': `${chatWidth}px`,
            flex: 'none',
            overflow: 'hidden',
            position: 'sticky',
            top: 0,
            height: '100vh',
            boxSizing: 'border-box',
            zIndex: 6,
          } as CSSProperties
        }
      >
        {drawn && (
          <div
            className="panel-drawn"
            key={drawnKind}
            style={{ width: `min(${chatWidth + (indexBeside ? indexWidth : 0)}px, 94vw)` }}
          >
            <Panel
              ctl={{ ...ctl, panel: drawn }}
              index={drawn.kind === 'chat' ? indexStudy : undefined}
              indexBeside={indexBeside}
              canSplitIndex={canSplitIndex}
            />
          </div>
        )}
        {panel && panel.kind !== 'style' && (
          <PanelResize
            label={panel.kind === 'data' ? 'Data width' : 'Chat width'}
            width={chatWidth}
            resize={setPanelWidth}
            maxWidth={chatLimit}
          />
        )}
      </div>

      <div
        className={`essay-sheet ${card ? 'floating-paper' : ''}`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('Files')) e.preventDefault()
        }}
        onDrop={dropData}
        style={{
          flex: 1,
          minWidth: 0,
          position: 'relative',
          zIndex: 1,
          display: 'grid',
          gridTemplateRows: 'auto auto',
          alignContent: 'start',
          background: 'transparent',
          boxSizing: 'border-box',
        }}
      >
        <div
          className="essay-header"
          style={{
            gridColumn: '1 / -1',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            position: 'sticky',
            top: 0,
            zIndex: 5,
            background:
              bdOn || card
                ? 'transparent'
                : 'linear-gradient(var(--paper) 70%, color-mix(in srgb, var(--paper) 0%, transparent))',
          }}
        >
          <button
            className="essay-back rail-control hover-full"
            aria-label="All stories"
            onClick={goHome}
            style={{ font: `400 13px/1 ${SANS}` }}
          >
            <span aria-hidden="true" style={{ opacity: 0.5 }}>
              ←
            </span>
          </button>
          <div className="essay-utilities">
            <div className="essay-status" style={mono}>
              <AIConnection />
              <span className={`essay-count${saveTrouble ? ' has-trouble' : ''}`}>
                {wordCount(story).toLocaleString()} WORDS
                <span className="essay-saved">
                  {' · '}
                  {saveError ? 'LOCAL SAVE FAILED' : saving ? 'SAVING LOCALLY…' : 'SAVED LOCALLY'}
                  {cloudStatus ? ` · ${cloudStatus}` : ''}
                </span>
              </span>
            </div>
            <FullscreenButton />
          </div>
        </div>

        <EssaySelection text={storyText(story)}>
          <div className="essay-main" style={{ rowGap: V.gap }}>
            {card && (
              <div className="floating-paper-surface" aria-hidden="true" style={{ background: V.bg }} />
            )}
            <div className="essay-title">
              <AutoTextarea
                className="prose-input"
                data-id="title"
                placeholder="Untitled"
                value={story.title}
                onChange={(e) => setTitle(e.currentTarget.value)}
                rich={{ marks: story.formatting?.title, onChange: setTitle }}
                onFocus={clearFocus}
                onKeyDown={titleKey}
                key={V.title || 'plain'}
                style={titleLook(V)}
              />
            </div>

            <div
              className="essay-orbs"
              onMouseEnter={() => setOrbsHov(true)}
              onMouseLeave={() => setOrbsHov(false)}
              style={{
                gridColumn: 1,
                gridRow: 2,
                position: 'sticky',
                top: 110,
                zIndex: 5,
                alignSelf: 'start',
                display: 'flex',
                flexDirection: 'column',
                gap: 26,
                alignItems: 'flex-start',
                padding: '0 20px 20px var(--rail-left)',
                justifySelf: 'start',
              }}
            >
              {orb('data', 'transparent')}
              {orb('style', 'conic-gradient(currentColor 0 50%, transparent 50%)')}
              {orb('chat', 'radial-gradient(circle, currentColor 0 3px, transparent 3.5px)')}
            </div>

            <div
              className="essay-content"
              onClick={continueBelow}
              style={{
                gridColumn: '1 / -1',
                gridRow: 2,
                padding: '0 0 40vh',
                display: 'grid',
                gridTemplateColumns: 'subgrid',
                alignContent: 'start',
                rowGap: V.gap,
                fontFamily: FONTS[V.bodyFont],
                fontSize: V.size,
                lineHeight: 1.75,
              }}
            >
              <Blocks ctl={ctl} />
              <StorySources sources={story.sources} />
            </div>
          </div>
        </EssaySelection>
        <History
          story={story}
          open={historyOpen}
          toggle={() => setHistoryOpen((v) => !v)}
          restore={restoreVersion}
        />
      </div>
      <ClipSelection
        study={indexStudy}
        reveal={() => {
          setPanel({ kind: 'chat' })
          setChatFocus(null)
          indexStudy.setOpen(true)
        }}
      />
    </div>
  )
}
