# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Solo developers and agent-builders using Codex to build software locally. They need to understand what an agent did, what code existed at each point, and how those changes relate over time.

## Product Purpose

Javelin records an agent-built repository locally. It combines code snapshots, agent context, and an ordered event ledger in one SQLite-backed repository. Success means a developer can inspect and restore the exact code state connected to an agent prompt or tool action without reconstructing the session by hand.

## Positioning

Javelin links code state and agent trace at the same event sequence. Git-like file history and Codex hook events become one inspectable local timeline.

## Operating Context

The developer runs `jv init` in a project opened in Codex. Codex hooks capture prompts, tool calls, file changes, responses, sessions, and checkpoints automatically. The developer opens the local web viewer to inspect the repository, filter the ledger, view file content or diffs, and restore a checkpoint.

## Capabilities and Constraints

- TypeScript, Effect, and Bun runtime.
- SQLite database stored at `.javelin/repo.db`.
- Project-local Codex hooks installed by `jv init`.
- Viewer is local-only and does not require cloud access.
- The dashboard must preserve timeline filtering, event detail, file viewing, diff viewing, checkpoint restore, refresh, and capture actions.
- Captured values are local repository data. The UI must label illustrative or empty states honestly and must not invent agent activity.

## Brand Commitments

The product name is Javelin. The repository calls the three linked areas the code plane, context plane, and timeline.

## Evidence on Hand

- `public/index.html`, `public/app.js`, and `public/styles.css` contain the current local repository viewer.
- The running viewer is available at `http://127.0.0.1:4242/` during development.
- The dashboard reads `/api/summary`, `/api/timeline`, `/api/file`, `/api/change`, `/api/capture`, and `/api/restore`.

## Product Principles

- Show code state and agent context together.
- Preserve exact history instead of summarizing away evidence.
- Make the event order easy to scan.
- Keep repository data local and inspectable.
- Make restore and investigation feel safe and reversible.
