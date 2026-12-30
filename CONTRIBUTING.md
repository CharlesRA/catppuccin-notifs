# Contributing

Thanks for helping. For a bug, open an issue with your system, your Claude Code version
(`claude --version`) and what you expected. For a new feature, open an issue first so we agree on
it before you write it.

## Check your change

You need Claude Code 2.1.358 or later. There is nothing else to install.

```bash
claude plugin validate . --strict
claude plugin test .
```

Both run on every pull request. The tests play the desktop app with fictional sessions, so they
need no account.

## Try it in the app

```bash
claude plugin marketplace add /path/to/your/clone
claude plugin install catppuccin-notifs@catppuccin-notifs
```

After a change, raise `version` in `.claude-plugin/plugin.json`, run
`claude plugin update catppuccin-notifs@catppuccin-notifs`, and restart the app: a plugin only
updates when its version changes.

## Where things are

| | |
|---|---|
| `hooks/cards.ts` | Which sessions get a card, and in what order. Pure functions, no call to the app |
| `hooks/looks.ts` | The words, colors and icons |
| `hooks/register.tsx` | The look at the sessions every ten seconds, the cards and their buttons |
| `types/index.d.ts` | The shapes they share |

## Good habits here

- A change of behavior comes with a test.
- Every open session runs this plugin, so what it does every ten seconds must stay light.
- Add a line to `CHANGELOG.md`.
