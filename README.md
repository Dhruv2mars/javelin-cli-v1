# Javelin V1

Javelin is a local repository timeline for agent-built code. V1 uses TypeScript, Effect, Bun, and SQLite.

```text
project/
├── your files
└── .javelin/repo.db
```

The database holds the code snapshots, agent context, and ordered events linking them. Javelin does not need a cloud account.

## Run

```bash
npm install -g javelin-cli-v1
jv init ./notes-app
cd notes-app
jv web
```

Open `http://127.0.0.1:4242`.

For a manual proof without Codex hooks:

```bash
jv init
jv prompt "Build a note taking app"
printf 'first note\n' > notes.txt
jv response "Created the first screen"
jv capture --label "first prompt"
jv timeline
jv web
```

## Codex hooks

`jv init` installs native matcher-group entries to project-local `.codex/hooks.json` automatically. It also enables `codex_hooks = true` in `.codex/config.toml`. Reopen the Codex project and trust the hooks if Codex asks. After that, prompts, tool calls, file changes, responses, and checkpoints enter SQLite automatically. No `jv prompt`, `jv response`, or `jv capture` commands needed. `jv install-codex` remains as an idempotent repair command.

Codex desktop/plugin support depends on the Codex build exposing project hooks. If hooks do not fire, `jv prompt`, `jv response`, and `jv capture` still exercise the complete local repository path.

## Commands

```text
jv init [path]
jv status
jv capture [--label name]
jv prompt "text"
jv response "text"
jv tool <name> [json]
jv hook
jv timeline [--json]
jv checkpoints [--json]
jv restore <checkpoint-id>
jv install-codex
jv web [--port 4242]
```

## Release

```bash
npm pack --dry-run
npm run release:tag
```

## License note

This V1 is an original TypeScript implementation of the narrow ideas needed for the prototype. It does not copy Git source. Entire’s MIT license can be reused with its notice if code is ported later; Git source is GPLv2 and should not be copied into a differently licensed distribution without handling that license.
