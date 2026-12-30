# catppuccin-notifs

[Catppuccin](https://catppuccin.com) notification cards for the Claude Code desktop app. When
another session needs you, a card says so right above the message box of the one you are in.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/cards-dark.png">
  <img src="docs/cards-light.png" width="720" alt="Two cards above the message box: Claude is waiting for you in one session, a task is finished in another">
</picture>

<sub>The images on this page are drawn from what the plugin displays, with made-up sessions. The app's own style differs a little.</sub>

- **See who needs you.** Sessions that wait for an answer, that failed, or that finished.
- **Go there in one click.** **Open** takes you to the session.
- **Dismiss once.** A card you close is closed in all your sessions, until something new happens.
- **Stays on your machine.** No account and no network request.

## Install

```bash
claude plugin marketplace add CharlesRA/catppuccin-notifs
claude plugin install catppuccin-notifs@catppuccin-notifs
```

Or in the app: **+** next to the message box, then Plugins, Add marketplace,
`CharlesRA/catppuccin-notifs`.

The sessions you open next have the cards. Restart the app to get them in the sessions that are
already open.

Requirements: the Claude Code desktop app, with Claude Code 2.1.358 or later. The plugin does
nothing in the terminal.

## The cards

| | Color | Shows when | Goes away when |
|---|---|---|---|
| **Claude is waiting for you** | Peach | A session waits for an answer or a permission | You answer |
| **A session failed** | Red | A session stopped on an error | You open it |
| **Task finished** | Green | A session finished and you have not read it | You read it |

The most urgent come first. Two cards show at most, and the others are counted:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/more-dark.png">
  <img src="docs/more-light.png" width="720" alt="A session that waits, a session that failed, and three more">
</picture>

## Good to know

- **Up to ten seconds late.** The plugin looks at your sessions every ten seconds.
- **Only inside the app.** When you are in another app, the notifications of the Claude app itself
  still reach you. This plugin does not change them.
- **Sessions Claude started** get no card when they finish: the session that started them follows
  their result. They get one when they wait for you or fail.
- **Your theme stays yours.** The icons and borders are Catppuccin, and the text and buttons follow
  the app. For the whole look, add [catppuccin-desktop](https://github.com/CharlesRA/catppuccin-desktop).
- **Windows and Linux** are supported in the code but were only tried on macOS.
  [Tell me](https://github.com/CharlesRA/catppuccin-notifs/issues) if something is off.

## What it can access

- **Your list of sessions**: their title, state, last activity and link. It never asks for their
  messages. It gets them from the desktop app's built-in MCP server, `ccd_session_mgmt`, and calls
  no other server.
- **One command**, run when you press **Open**: your system's own opener (`open`, `xdg-open` or
  `rundll32`) with the link of that session.
- **One file** in `~/.claude/plugins/store`, which remembers the cards you dismissed.

The plugin itself makes no network request, reads none of your project's files and starts no model
call.

## Contributing

Bug reports and pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md). What changed in
each version is in [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE). Not affiliated with Anthropic or the Catppuccin organization. The palette is
[Catppuccin's](https://catppuccin.com/palette).
