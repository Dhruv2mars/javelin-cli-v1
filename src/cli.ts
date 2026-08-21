#!/usr/bin/env bun
import { Effect } from "effect"
import { readFile } from "node:fs/promises"
import {
  appendEvent,
  captureWorkspace,
  closeRepository,
  findRepoRoot,
  getSummary,
  initRepository,
  installCodexHooks,
  listCheckpoints,
  listTimeline,
  openRepository,
  recordHook,
  recordPrompt,
  recordResponse,
  recordTool,
  restoreCheckpoint,
} from "./domain"
import { startServer } from "./server"

const args = Bun.argv.slice(2)
const command = args[0] ?? "help"
const flag = (name: string) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}
const has = (name: string) => args.includes(name)
const run = <A>(program: Effect.Effect<A, Error>) => Effect.runPromise(program)

const json = (value: unknown) => console.log(JSON.stringify(value, null, 2))
const usage = () => console.log(`Javelin V1

Usage:
  jv init [path]                         Create a SQLite-backed repository
  jv status                              Show repository summary
  jv capture [--label name]             Snapshot current files and create checkpoint
  jv prompt "text" [--session id]       Record agent prompt
  jv response "text" [--turn id]        Record agent response
  jv tool <name> [json]                  Record agent tool event
  jv hook                                Ingest one Codex hook JSON object from stdin
  jv timeline [--json]                  Show combined code/context event ledger
  jv checkpoints [--json]               List restorable checkpoints
  jv restore <checkpoint-id>            Restore code from checkpoint
  jv install-codex                      Install project Codex hooks
  jv web [--port 4242]                  Open local repository viewer
`)

const open = async () => {
  const root = await run(findRepoRoot())
  return run(openRepository(root))
}

const main = async () => {
  if (command === "help" || command === "--help" || command === "-h") return usage()
  if (command === "init") {
    const repo = await run(initRepository(args[1] ?? process.cwd()))
    const hooks = await installCodexHooks(repo)
    console.log(`Initialized Javelin repository: ${repo.root}`)
    console.log(`SQLite database: ${repo.dbPath}`)
    console.log(`Automatic Codex capture: ${hooks.hooksPath}`)
    closeRepository(repo)
    return
  }
  if (command === "web") {
    const repo = await open()
    await startServer(repo, Number(flag("--port") ?? 4242))
    return
  }
  const repo = await open()
  try {
    if (command === "status") return json(getSummary(repo))
    if (command === "timeline") {
      const events = listTimeline(repo)
      if (has("--json")) return json(events)
      for (const event of events.reverse()) {
        const suffix = event.path ? ` ${event.path}` : event.checkpointId ? ` ${event.checkpointId.slice(0, 8)}` : ""
        console.log(`#${event.sequence} ${event.occurredAt.slice(11, 19)} ${event.kind}${suffix}`)
      }
      return
    }
    if (command === "checkpoints") return has("--json") ? json(listCheckpoints(repo)) : listCheckpoints(repo).forEach(checkpoint => console.log(`${checkpoint.id} ${checkpoint.createdAt} ${checkpoint.files} files ${checkpoint.label ?? ""}`))
    if (command === "capture") return json(await captureWorkspace(repo, { label: flag("--label"), force: has("--force") }))
    if (command === "prompt") {
      const text = args.slice(1).filter(item => !item.startsWith("--") && item !== flag("--session")).join(" ")
      return json(recordPrompt(repo, text, { sessionId: flag("--session") }))
    }
    if (command === "response") {
      const text = args.slice(1).filter(item => !item.startsWith("--") && item !== flag("--turn")).join(" ")
      return json(recordResponse(repo, text, { turnId: flag("--turn") }))
    }
    if (command === "tool") {
      const name = args[1] ?? "unknown"
      const raw = args[2] ? JSON.parse(args[2]) : {}
      return json(recordTool(repo, name, raw))
    }
    if (command === "hook") {
      const input = await new Response(Bun.stdin.stream()).text()
      const payload = JSON.parse(input || "{}") as Record<string, unknown>
      const result = await recordHook(repo, payload)
      console.log(JSON.stringify({ continue: true, javelin: result }))
      return
    }
    if (command === "restore") {
      if (!args[1]) throw new Error("Usage: jv restore <checkpoint-id>")
      return json(await restoreCheckpoint(repo, args[1]))
    }
    if (command === "install-codex") return json(await installCodexHooks(repo))
    if (command === "event") {
      return json({ sequence: appendEvent(repo, { kind: args[1] ?? "note", payload: { text: args.slice(2).join(" ") } }) })
    }
    usage()
  } finally {
    if (command !== "web") closeRepository(repo)
  }
}

main().catch(error => {
  console.error(`jv: ${error instanceof Error ? error.message : String(error)}`)
  process.exitCode = 1
})
