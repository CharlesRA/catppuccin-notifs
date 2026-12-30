/** Why a session gets a card: it waits for an answer, it failed, or it finished unread. */
export type Kind = 'waiting' | 'failed' | 'done'

export type Card = {
  sessionId: string
  kind: Kind
  title: string
  link?: string
  /** In milliseconds since 1970. */
  lastActivityAt?: number
}

/** What is on screen, and the time its ages are counted from. */
export type Board = { cards: Card[]; at: number }

declare module 'claude-code' {
  interface PluginState {
    'catppuccin-notifs': { board: Board }
  }
}
