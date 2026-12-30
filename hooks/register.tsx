import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Board, Card } from '../types'
import { ago, cardsOf, markOf, openCommand } from './cards'
import { drawIcon, LOOKS } from './looks'

const LOOK_EVERY = 10_000
const REDRAW_AGES_EVERY = 60_000
const MAX_CARDS = 2
/** One key per session, in the store that all the sessions share. */
const DISMISSED = 'dismissed:'

const EMPTY: Board = { cards: [], at: 0 }
const board = atom({ plugin: 'catppuccin-notifs', key: 'board' } as const, EMPTY)

const isSame = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** The other sessions of the desktop app. Throws when the app does not answer. */
async function listSessions($: EngineInterface): Promise<unknown> {
  const { content, isError } = await $.mcp.call('ccd_session_mgmt', 'list_sessions', { limit: 100 })
  const texts = content.map(block => block.text ?? '')
  // The app may put a note in plain words beside the list.
  const list = texts.find(text => text.startsWith('['))

  if (isError || list === undefined) {
    throw new Error(texts.join(' '))
  }

  return JSON.parse(list)
}

async function isDismissed($: EngineInterface, card: Card): Promise<boolean> {
  return (await $.store.get(`${DISMISSED}${card.sessionId}`)) === markOf(card)
}

async function look($: EngineInterface): Promise<void> {
  if (!(await $.session.surfaces()).includes('desktop')) {
    return
  }

  const found = cardsOf(await listSessions($))
  const dismissed = await Promise.all(found.map(card => isDismissed($, card)))
  const cards = found.filter((_, index) => !dismissed[index])
  const at = await $.clock.now()
  await update($, board, now => {
    const isFresh = cards.length === 0 || at - now.at < REDRAW_AGES_EVERY

    return isFresh && isSame(now.cards, cards) ? now : { cards, at }
  })
}

/** Looks at the other sessions, then again every few seconds. A failed look changes nothing. */
async function follow($: EngineInterface): Promise<void> {
  try {
    await look($)
  } catch (error) {
    $.ui.log(String(error), { to: 'debug' })
  }
  $.clock.after(LOOK_EVERY, () => void follow($))
}

async function hide($: EngineInterface, card: Card): Promise<void> {
  await update($, board, ({ cards, at }) => ({
    cards: cards.filter(one => one.sessionId !== card.sessionId),
    at,
  }))
}

async function dismiss($: EngineInterface, card: Card): Promise<void> {
  await $.store.set(`${DISMISSED}${card.sessionId}`, markOf(card))
  await hide($, card)
}

async function open($: EngineInterface, card: Card, link: string): Promise<void> {
  try {
    const { platform } = await $.session.info()
    const { exitCode, stderr } = await $.process.run(openCommand(platform, link))

    if (exitCode !== 0) {
      throw new Error(stderr)
    }
  } catch (error) {
    $.ui.log(String(error), { to: 'debug' })
    $.ui.toast('This session could not be opened. Open it from the sidebar.')

    return
  }

  // Opening a session does not answer it: its card comes back if it still waits.
  await (card.kind === 'waiting' ? hide($, card) : dismiss($, card))
}

export const register: Register = on => {
  let isFollowing = false

  on('session.start', ($, e, next) => {
    if (!isFollowing) {
      isFollowing = true
      void follow($)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const { cards, at } = await read($, board)

    if (e.surface !== 'desktop' || e.props.hasSurvey || cards.length === 0) {
      return next(e)
    }

    const { Box, Button, Svg, Text } = $.ui.resolve(e)
    const more = cards.length - MAX_CARDS

    return (
      <Box flexDirection="column" gap="xs">
        {cards.slice(0, MAX_CARDS).map(card => {
          const { sessionId, kind, title, link, lastActivityAt } = card
          const { text, color } = LOOKS[kind]
          const detail = [title, ago(lastActivityAt, at)].filter(part => part !== '').join(' · ')

          return (
            <Box
              key={sessionId}
              gap="md"
              alignItems="center"
              paddingX="md"
              paddingY="sm"
              borderStyle="round"
              borderColor={color}
            >
              <Svg source={drawIcon(LOOKS[kind])} alt={text} width={34} height={34} />
              <Box flexDirection="column" flexGrow={1} flexShrink={1} minWidth={0}>
                <Text weight="medium">{text}</Text>
                <Text size="footnote" dimColor wrap="truncate-end">
                  {detail}
                </Text>
              </Box>
              <Box gap="xs" alignItems="center">
                {link !== undefined && (
                  <Button key={`open-${sessionId}`} label="Open" onPress={() => open($, card, link)} />
                )}
                <Button key={`dismiss-${sessionId}`} label="Dismiss" plain onPress={() => dismiss($, card)}>
                  ✕
                </Button>
              </Box>
            </Box>
          )
        })}
        {more > 0 && (
          <Text size="footnote" dimColor>
            + {more} more
          </Text>
        )}
      </Box>
    )
  })
}
