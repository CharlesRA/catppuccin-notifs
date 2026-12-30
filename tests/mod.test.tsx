import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

type Session = { sessionId: string; title: string; link: string; state: string; lastActivityAt: string }

const NOW = Date.parse('2026-01-01T00:08:00.000Z')

const session = (sessionId: string, title: string, state: string, minute = 3): Session => ({
  sessionId,
  title,
  link: `claude://session/${sessionId}`,
  state,
  lastActivityAt: `2026-01-01T00:0${minute}:00.000Z`,
})

type AppOptions = { sessions?: Session[]; stored?: Record<string, unknown>; surface?: 'desktop' | 'terminal' }

/** The desktop app beneath the plugin: its other sessions, and what the plugin asked of it. */
const app = (on: On, { sessions = [], stored = {}, surface = 'desktop' }: AppOptions = {}) => {
  const calls: string[] = []
  const opened: string[] = []
  const toasts: string[] = []
  const is = { up: true, opening: true, chatty: false }
  const clock = mock.clock(on, { now: NOW })
  mock.store(on, stored)
  on('ui.log', () => ({ value: undefined }))
  on('ui.toast', (_, e) => {
    toasts.push(e.text)

    return { value: undefined }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: [surface] }))
  on('session.info', () => ({ value: { transcriptPath: '/transcript', platform: 'macos' as const } }))
  on('mcp.call', (_, e) => {
    calls.push(`${e.server} ${e.tool}`)

    if (!is.up) {
      throw new Error('no such server')
    }

    const list = { type: 'text', text: JSON.stringify(sessions) }
    const note = { type: 'text', text: 'Some sessions may be missing.' }

    return { value: { content: is.chatty ? [note, list, note] : [list], isError: false } }
  })
  on('process.run', (_, e) => {
    opened.push(e.argv.join(' '))

    return {
      value: {
        exitCode: is.opening ? 0 : 1,
        stdout: '',
        stderr: '',
        isStdoutTruncated: false,
        isStderrTruncated: false,
      },
    }
  })

  return { calls, clock, is, opened, sessions, toasts }
}

const mount = ($: Engine, surface: 'desktop' | 'terminal' = 'desktop', hasSurvey = false) =>
  $.ui.mount({
    plugin: 'catppuccin-notifs',
    surface,
    component: 'AbovePrompt',
    props: {
      hasSurvey,
      isCollapsed: false,
      isWorking: false,
      maxRows: 20,
      bodyColumns: 100,
      scroll: { offset: 0, bodyRows: 20 },
      view: {},
    },
  })

type Ui = Awaited<ReturnType<typeof mount>>

/** Starts a session, and lets its first look at the others finish. */
const start = async ($: Engine, { clock }: ReturnType<typeof app>, surface: 'desktop' | 'terminal' = 'desktop') => {
  await $.session.start({ cwd: '/work', surface, isInteractive: true })
  await clock.advance(1)

  return mount($, surface)
}

const texts = async (ui: Ui) => (await ui.findAll({ type: 'Text' })).map(text => text.text)

test('a session that waits gets a card', async ($, on) => {
  const ui = await start($, app(on, { sessions: [session('a', 'Login page', 'needs_input')] }))

  expect(await texts(ui)).toEqual(['Claude is waiting for you', 'Login page · 5m ago'])
})

test('a failed session and a finished one say so', async ($, on) => {
  const sessions = [session('a', 'Dependencies', 'failed'), session('b', 'PDF export', 'unread')]
  const ui = await start($, app(on, { sessions }))

  expect(await texts(ui)).toEqual([
    'A session failed',
    'Dependencies · 5m ago',
    'Task finished',
    'PDF export · 5m ago',
  ])
})

test('nothing shows when no session needs you', async ($, on) => {
  const ui = await start($, app(on, { sessions: [session('a', 'Login page', 'idle')] }))

  expect(await texts(ui)).toEqual([])
})

test('a card comes and goes with the state of its session', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'working')] })
  const ui = await start($, desktop)

  desktop.sessions.splice(0, 1, session('a', 'Login page', 'needs_input'))
  await desktop.clock.advance(10_000)
  expect((await texts(ui))[0]).toBe('Claude is waiting for you')

  desktop.sessions.splice(0, 1, session('a', 'Login page', 'working'))
  await desktop.clock.advance(10_000)
  expect(await texts(ui)).toEqual([])
})

test('the age of a card moves on', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input')] })
  const ui = await start($, desktop)

  await desktop.clock.advance(120_000)
  expect((await texts(ui))[1]).toBe('Login page · 7m ago')
})

test('two cards show, and the others are counted', async ($, on) => {
  const sessions = ['a', 'b', 'c', 'd'].map(id => session(id, `Session ${id}`, 'needs_input'))
  const ui = await start($, app(on, { sessions }))
  const shown = await texts(ui)

  expect(shown.filter(text => text === 'Claude is waiting for you').length).toBe(2)
  expect(shown.at(-1)).toBe('+ 2 more')
})

test('Open hands the link of the session to the system', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input')] })
  const ui = await start($, desktop)

  await ui.press({ key: 'open-a' })
  expect(desktop.opened).toEqual(['open claude://session/a'])
  expect(await texts(ui)).toEqual([])
})

test('a session that still waits after Open gets its card back', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input')] })
  const ui = await start($, desktop)

  await ui.press({ key: 'open-a' })
  await desktop.clock.advance(10_000)
  expect((await texts(ui))[0]).toBe('Claude is waiting for you')
})

test('a failed session that was opened does not come back', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Dependencies', 'failed')] })
  const ui = await start($, desktop)

  await ui.press({ key: 'open-a' })
  await desktop.clock.advance(10_000)
  expect(await texts(ui)).toEqual([])
})

test('a session that does not open keeps its card and says so', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Dependencies', 'failed')] })
  const ui = await start($, desktop)

  desktop.is.opening = false
  await ui.press({ key: 'open-a' })
  expect(desktop.toasts).toEqual(['This session could not be opened. Open it from the sidebar.'])
  expect((await texts(ui))[0]).toBe('A session failed')
})

test('a dismissed card stays away until something new happens', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input', 3)] })
  const ui = await start($, desktop)

  await ui.press({ key: 'dismiss-a' })
  expect(await texts(ui)).toEqual([])
  await desktop.clock.advance(10_000)
  expect(await texts(ui)).toEqual([])

  desktop.sessions.splice(0, 1, session('a', 'Login page', 'needs_input', 7))
  await desktop.clock.advance(10_000)
  expect((await texts(ui))[0]).toBe('Claude is waiting for you')
})

test('a card dismissed in another session does not show here', async ($, on) => {
  const waiting = session('a', 'Login page', 'needs_input', 3)
  const stored = { 'dismissed:a': `waiting@${Date.parse(waiting.lastActivityAt)}` }
  const ui = await start($, app(on, { sessions: [waiting], stored }))

  expect(await texts(ui)).toEqual([])
})

test('the cards stay while the app does not answer', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input')] })
  const ui = await start($, desktop)

  desktop.is.up = false
  await desktop.clock.advance(10_000)
  expect((await texts(ui))[0]).toBe('Claude is waiting for you')

  desktop.is.up = true
  desktop.sessions.splice(0, 1)
  await desktop.clock.advance(10_000)
  expect(await texts(ui)).toEqual([])
})

test('a note beside the list of sessions does not hide it', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input')] })
  desktop.is.chatty = true
  const ui = await start($, desktop)

  expect((await texts(ui))[0]).toBe('Claude is waiting for you')
})

test('a survey takes the place of the cards', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input')] })
  await start($, desktop)

  expect(await texts(await mount($, 'desktop', true))).toEqual([])
})

test('the terminal asks the app for nothing', async ($, on) => {
  const desktop = app(on, { sessions: [session('a', 'Login page', 'needs_input')], surface: 'terminal' })
  const ui = await start($, desktop, 'terminal')

  expect(await texts(ui)).toEqual([])
  expect(desktop.calls).toEqual([])
})
