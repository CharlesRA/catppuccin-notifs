import { describe, expect, test } from 'claude-code/testing'

import { ago, cardsOf, markOf, openCommand } from '../hooks/cards'

const row = (sessionId: string, state: string | undefined, minute = 0, more = {}) => ({
  sessionId,
  title: `Title of ${sessionId}`,
  link: `claude://session/${sessionId}`,
  isArchived: false,
  lastActivityAt: `2026-01-01T00:0${minute}:00.000Z`,
  ...(state !== undefined && { state }),
  ...more,
})

const ids = (rows: unknown) => cardsOf(rows).map(card => card.sessionId)

describe('the sessions that get a card', () => {
  test('one that waits, one that failed and one that finished', () => {
    const cards = cardsOf([row('a', 'needs_input'), row('b', 'failed'), row('c', 'unread')])

    expect(cards.map(card => card.kind)).toEqual(['waiting', 'failed', 'done'])
  })

  test('a card carries what it shows and opens', () => {
    expect(cardsOf([row('a', 'needs_input', 3)])).toEqual([
      {
        sessionId: 'a',
        kind: 'waiting',
        title: 'Title of a',
        link: 'claude://session/a',
        lastActivityAt: Date.parse('2026-01-01T00:03:00.000Z'),
      },
    ])
  })

  test('not one that works, rests or has no known state', () => {
    expect(ids([row('a', 'working'), row('b', 'idle'), row('c', undefined)])).toEqual([])
  })

  test('not an archived one', () => {
    expect(ids([row('a', 'needs_input', 0, { isArchived: true })])).toEqual([])
  })

  test('not one Claude started that finished: the session that started it follows it', () => {
    expect(ids([row('a', 'unread', 0, { startedBy: 'own' })])).toEqual([])
  })

  test('one Claude started that waits or failed', () => {
    const startedBy = 'own'

    expect(ids([row('a', 'needs_input', 0, { startedBy }), row('b', 'failed', 0, { startedBy })])).toEqual(['a', 'b'])
  })

  test('the most urgent first, then the latest', () => {
    const rows = [row('a', 'unread', 9), row('b', 'needs_input', 1), row('c', 'failed', 5), row('d', 'needs_input', 2)]

    expect(ids(rows)).toEqual(['d', 'b', 'c', 'a'])
  })

  test('none from an answer that is not a list of sessions', () => {
    expect(ids(undefined)).toEqual([])
    expect(ids('refused')).toEqual([])
    expect(ids([null, 3, { state: 'failed' }])).toEqual([])
  })
})

describe('the mark of a dismissed card', () => {
  const marks = (...rows: unknown[]) => cardsOf(rows).map(markOf)

  test('stays the same while nothing new happens', () => {
    expect(marks(row('a', 'needs_input', 1))).toEqual(marks(row('a', 'needs_input', 1)))
  })

  test('changes with the state and with new activity', () => {
    const different = new Set([
      ...marks(row('a', 'needs_input', 1)),
      ...marks(row('a', 'failed', 1)),
      ...marks(row('a', 'needs_input', 2)),
    ])

    expect(different.size).toBe(3)
  })
})

test('ages are short', () => {
  const now = Date.parse('2026-01-10T00:00:00.000Z')
  const minutes = (count: number) => now - count * 60_000

  expect(ago(minutes(0), now)).toBe('just now')
  expect(ago(minutes(5), now)).toBe('5m ago')
  expect(ago(minutes(59.9), now)).toBe('59m ago')
  expect(ago(minutes(60), now)).toBe('1h ago')
  expect(ago(minutes(60 * 24 * 2), now)).toBe('2d ago')
  expect(ago(minutes(-1), now)).toBe('just now')
  expect(ago(undefined, now)).toBe('')
})

test('a link opens with the opener of the system', () => {
  expect(openCommand('macos', 'claude://a')).toEqual(['open', 'claude://a'])
  expect(openCommand('linux', 'claude://a')).toEqual(['xdg-open', 'claude://a'])
  expect(openCommand('windows', 'claude://a')).toEqual(['rundll32', 'url.dll,FileProtocolHandler', 'claude://a'])
})
