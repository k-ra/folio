import type { WriteCtl } from './ctl'
import { DEFAULT_CHAT_PROMPT } from '../ai/chatSettings'
import Menu, { MenuRow } from '../ui/Menu'
import './chatSettings.css'

const settingsOf = (ctl: WriteCtl) => ctl.story.chatSettings || {}

/** How Folio should answer belongs to the conversation, so it opens from the conversation's own dots. */
export function ChatMenu({ ctl }: { ctl: WriteCtl }) {
  const settings = settingsOf(ctl)
  if (settings.offlineSample) return null
  return (
    <Menu label="Chat settings" className="chat-menu">
      {() => (
        <>
          <label className="chat-prompt">
            How Folio replies
            <textarea
              aria-label="Chat system prompt"
              rows={8}
              maxLength={6000}
              disabled={ctl.busy}
              value={settings.systemPrompt ?? DEFAULT_CHAT_PROMPT}
              onChange={(e) => ctl.setChatSettings({ ...settings, systemPrompt: e.currentTarget.value })}
            />
          </label>
          {settings.systemPrompt !== undefined && settings.systemPrompt !== DEFAULT_CHAT_PROMPT && (
            <MenuRow
              icon="again"
              disabled={ctl.busy}
              onClick={() => ctl.setChatSettings({ ...settings, systemPrompt: undefined })}
            >
              Back to Folio's own
            </MenuRow>
          )}
        </>
      )}
    </Menu>
  )
}

/** Searching is decided message by message, so its switch sits beside the message. */
export function WebToggle({ ctl }: { ctl: WriteCtl }) {
  const settings = settingsOf(ctl)
  if (settings.offlineSample) return <span className="chat-sample-label">Sample replies</span>
  return (
    <button
      type="button"
      className="soft-button web-toggle"
      aria-label="Browse the web"
      aria-pressed={settings.browsing === true}
      disabled={ctl.busy}
      title="Needs an OpenAI key. Up to 3 searches a reply, billed to your key."
      onClick={() => ctl.setChatSettings({ ...settings, browsing: !settings.browsing })}
    >
      <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" aria-hidden="true">
        <circle cx="7" cy="7" r="5.6" />
        <path d="M1.4 7h11.2M7 1.4c2 1.7 2.6 3.6 2.6 5.6S9 10.9 7 12.6C5 10.9 4.4 9 4.4 7S5 3.1 7 1.4Z" />
      </svg>
      Web
    </button>
  )
}

export function WebTopic({ ctl }: { ctl: WriteCtl }) {
  const settings = settingsOf(ctl)
  if (settings.offlineSample || !settings.browsing) return null
  return (
    <label className="web-topic">
      <input
        aria-label="Public search topic"
        type="text"
        maxLength={500}
        disabled={ctl.busy}
        placeholder="What to search for"
        value={settings.searchTopic || ''}
        onChange={(e) => ctl.setChatSettings({ ...settings, searchTopic: e.currentTarget.value })}
      />
      <small>Only this goes to the search, never your story.</small>
    </label>
  )
}
