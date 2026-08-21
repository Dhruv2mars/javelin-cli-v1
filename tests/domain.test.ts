import { afterEach, describe, expect, test } from "bun:test"
import { mkdtemp, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect } from "effect"
import {
  captureWorkspace,
  closeRepository,
  getCheckpointFile,
  getFileChange,
  initRepository,
  listTimeline,
  openRepository,
  recordPrompt,
  recordResponse,
  recordHook,
  restoreCheckpoint,
  installCodexHooks,
} from "../src/domain"
import type { Repo } from "../src/domain"

const repos: Repo[] = []
const makeRepo = async () => {
  const root = await mkdtemp(join(tmpdir(), "javelin-test-"))
  const repo = await Effect.runPromise(initRepository(root))
  repos.push(repo)
  return { root, repo }
}
afterEach(() => { while (repos.length) closeRepository(repos.pop()!) })

describe("Javelin repository", () => {
  test("captures prompt, file changes, and checkpoint in one ledger", async () => {
    const { root, repo } = await makeRepo()
    await writeFile(join(root, "notes.txt"), "first note\n")
    const turn = recordPrompt(repo, "Build a note taking app")
    recordResponse(repo, "I created the first note screen", turn)
    const result = await captureWorkspace(repo, { ...turn, label: "first prompt" })
    expect(result.created).toBe(1)
    expect(result.checkpointId).toBeString()
    const timeline = listTimeline(repo)
    expect(timeline.map(event => event.kind)).toEqual(["checkpoint.created", "file.created", "response", "prompt"])
    expect(timeline.find(event => event.kind === "file.created")?.turnId).toBe(turn.turnId)
    expect(timeline.find(event => event.kind === "checkpoint.created")?.turnId).toBe(turn.turnId)
    expect(getCheckpointFile(repo, result.checkpointId!, "notes.txt")?.hash).toBeTruthy()
    const fileEvent = timeline.find(event => event.kind === "file.created")!
    expect(getFileChange(repo, fileEvent.sequence)?.after).toBe("first note\n")
  })

  test("restores a checkpoint and preserves exact bytes", async () => {
    const { root, repo } = await makeRepo()
    await writeFile(join(root, "notes.txt"), "version one\n")
    const first = await captureWorkspace(repo, { label: "v1" })
    await writeFile(join(root, "notes.txt"), "version two\n")
    await captureWorkspace(repo, { label: "v2" })
    await restoreCheckpoint(repo, first.checkpointId!)
    expect(await readFile(join(root, "notes.txt"), "utf8")).toBe("version one\n")
  })

  test("does not create duplicate checkpoint for unchanged workspace", async () => {
    const { root, repo } = await makeRepo()
    await writeFile(join(root, "app.ts"), "export const app = true\n")
    const first = await captureWorkspace(repo)
    const second = await captureWorkspace(repo)
    expect(first.checkpointId).toBeString()
    expect(second.checkpointId).toBeNull()
  })

  test("Codex hook sequence links file changes before final response", async () => {
    const { root, repo } = await makeRepo()
    await recordHook(repo, { hook_event_name: "SessionStart", session_id: "codex-session" })
    await recordHook(repo, { hook_event_name: "UserPromptSubmit", session_id: "codex-session", prompt: "Create note" })
    await writeFile(join(root, "note.txt"), "captured\n")
    await recordHook(repo, { hook_event_name: "PostToolUse", session_id: "codex-session", tool_name: "write_file" })
    await recordHook(repo, { hook_event_name: "Stop", session_id: "codex-session", response: "Done" })
    const timeline = listTimeline(repo).reverse()
    expect(timeline.map(event => event.kind)).toContain("file.created")
    expect(timeline.findIndex(event => event.kind === "file.created")).toBeLessThan(timeline.findIndex(event => event.kind === "response"))
  })

  test("installs native Codex matcher-group hook shape", async () => {
    const { repo, root } = await makeRepo()
    const installed = await installCodexHooks(repo)
    const settings = JSON.parse(await readFile(installed.hooksPath, "utf8")) as { hooks: Record<string, Array<{ matcher: string, hooks: Array<{ command: string }> }>> }
    expect(settings.hooks.UserPromptSubmit[0].matcher).toBe("")
    expect(settings.hooks.UserPromptSubmit[0].hooks[0].command).toContain(" hook")
    expect((await readFile(join(root, ".codex", "config.toml"), "utf8"))).toContain("codex_hooks = true")
  })
})
