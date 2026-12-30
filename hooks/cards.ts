import type { Card, Kind } from '../types'

const KINDS: Record<string, Kind> = { needs_input: 'waiting', failed: 'failed', unread: 'done' }
const URGENCY: Record<Kind, number> = { waiting: 0, failed: 1, done: 2 }
const MINUTE = 60_000

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null

const asCard = (row: unknown): Card | undefined => {
  if (!isRecord(row) || typeof row.sessionId !== 'string' || typeof row.title !== 'string') {
    return undefined
  }

  const kind = KINDS[String(row.state)]
  // The session that started this one follows its result.
  const isFollowed = kind === 'done' && row.startedBy !== undefined

  if (kind === undefined || isFollowed || row.isArchived === true) {
    return undefined
  }

  const lastActivityAt = Date.parse(String(row.lastActivityAt))

  return {
    sessionId: row.sessionId,
    kind,
    title: row.title,
    ...(typeof row.link === 'string' && { link: row.link }),
    ...(!Number.isNaN(lastActivityAt) && { lastActivityAt }),
  }
}

/** The cards for the sessions the app lists: the most urgent first, then the latest. */
export const cardsOf = (rows: unknown): Card[] =>
  (Array.isArray(rows) ? rows : [])
    .map(asCard)
    .filter(card => card !== undefined)
    .sort(
      (a, b) =>
        URGENCY[a.kind] - URGENCY[b.kind] || (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0),
    )

/** What a dismissal remembers: it no longer matches once something new happens in the session. */
export const markOf = ({ kind, lastActivityAt }: Card): string => `${kind}@${lastActivityAt ?? ''}`

/** How long ago, as short as a card needs it. */
export const ago = (at: number | undefined, now: number): string => {
  if (at === undefined) {
    return ''
  }

  const minutes = Math.floor((now - at) / MINUTE)

  if (minutes < 1) {
    return 'just now'
  }
  if (minutes < 60) {
    return `${minutes}m ago`
  }

  const hours = Math.floor(minutes / 60)

  return hours < 24 ? `${hours}h ago` : `${Math.floor(hours / 24)}d ago`
}

/** The command that hands a link to the system, which gives it to the app. */
export const openCommand = (platform: string | undefined, link: string): string[] => {
  if (platform === 'windows') {
    return ['rundll32', 'url.dll,FileProtocolHandler', link]
  }

  return [platform === 'macos' ? 'open' : 'xdg-open', link]
}
