import { Effect } from "effect"
import { Database } from "bun:sqlite"
import { createHash, randomUUID } from "node:crypto"
import { mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises"
import { dirname, join, relative, resolve, sep } from "node:path"

export type Repo = {
  root: string
  javelinDir: string
  dbPath: string
  db: Database
}

export type FileSnapshot = {
  path: string
  hash: string
  content: Buffer
  size: number
}

export type TimelineEvent = {
  sequence: number
  sessionId: string | null
  turnId: string | null
  kind: string
  path: string | null
  fileVersionId: number | null
  checkpointId: string | null
  payload: Record<string, unknown>
  occurredAt: string
  prompt: string | null
  response: string | null
}

export type CaptureResult = {
  checkpointId: string | null
  changed: number
  created: number
  modified: number
  deleted: number
  files: number
}

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  agent TEXT NOT NULL,
  started_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS turns (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id),
  prompt TEXT NOT NULL DEFAULT '',
  response TEXT,
  started_at TEXT NOT NULL,
  ended_at TEXT
);

CREATE TABLE IF NOT EXISTS files (
  path TEXT PRIMARY KEY,
  hash TEXT NOT NULL,
  size INTEGER NOT NULL,
  content BLOB NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS file_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  path TEXT NOT NULL,
  hash TEXT NOT NULL,
  size INTEGER NOT NULL,
  content BLOB NOT NULL,
  event_sequence INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS events (
  sequence INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id TEXT REFERENCES sessions(id),
  turn_id TEXT REFERENCES turns(id),
  kind TEXT NOT NULL,
  path TEXT,
  file_version_id INTEGER REFERENCES file_versions(id),
  payload_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checkpoints (
  id TEXT PRIMARY KEY,
  session_id TEXT REFERENCES sessions(id),
  turn_id TEXT REFERENCES turns(id),
  event_sequence INTEGER NOT NULL,
  root_hash TEXT NOT NULL,
  label TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS checkpoint_files (
  checkpoint_id TEXT NOT NULL REFERENCES checkpoints(id) ON DELETE CASCADE,
  path TEXT NOT NULL,
  hash TEXT NOT NULL,
  size INTEGER NOT NULL,
  content BLOB NOT NULL,
  PRIMARY KEY (checkpoint_id, path)
);

CREATE INDEX IF NOT EXISTS events_turn_idx ON events(turn_id, sequence);
CREATE INDEX IF NOT EXISTS events_kind_idx ON events(kind, sequence);
CREATE INDEX IF NOT EXISTS checkpoints_sequence_idx ON checkpoints(event_sequence DESC);
`

const IGNORED_DIRS = new Set([".git", ".javelin", "node_modules", ".next", "dist", "coverage", ".turbo"])
const IGNORED_FILES = new Set([".DS_Store"])

const isSecretFile = (name: string) =>
  (name.startsWith(".env") && name !== ".env.example") ||
  /\.(pem|key|p12|pfx)$/i.test(name)

export const now = () => new Date().toISOString()

export const hashBytes = (content: Uint8Array) => createHash("sha256").update(content).digest("hex")

export const hashText = (text: string) => hashBytes(Buffer.from(text))

export const redact = (value: string) => value
  .replace(/sk-[A-Za-z0-9_-]{12,}/g, "<redacted-secret>")
  .replace(/gh[pousr]_[A-Za-z0-9_]{12,}/g, "<redacted-token>")
  .replace(/Bearer\s+[A-Za-z0-9._-]{12,}/gi, "Bearer <redacted-token>")
  .replace(/(api[_-]?key|token|password|secret)\s*[:=]\s*[^\s,}]+/gi, "$1=<redacted>")

const effectError = (error: unknown) => error instanceof Error ? error : new Error(String(error))

export const findRepoRoot = (start = process.cwd()): Effect.Effect<string, Error> => Effect.try({
  try: () => {
    let current = resolve(start)
    while (true) {
      if (Bun.file(join(current, ".javelin", "repo.db")).size > 0) return current
      const parent = dirname(current)
      if (parent === current) throw new Error("Not a Javelin repository. Run `jv init` first.")
      current = parent
    }
  },
  catch: effectError,
})

export const initRepository = (rootInput = process.cwd()): Effect.Effect<Repo, Error> => Effect.tryPromise({
  try: async () => {
    const root = resolve(rootInput)
    const javelinDir = join(root, ".javelin")
    await mkdir(javelinDir, { recursive: true })
    const dbPath = join(javelinDir, "repo.db")
    const db = new Database(dbPath)
    db.exec(SCHEMA)
    db.query("INSERT OR IGNORE INTO meta (key, value) VALUES ('schema_version', '1')").run()
    db.query("INSERT OR IGNORE INTO meta (key, value) VALUES ('repository_id', ?)").run(randomUUID())
    db.query("INSERT OR IGNORE INTO meta (key, value) VALUES ('created_at', ?)").run(now())
    await writeFile(join(javelinDir, ".gitignore"), "repo.db-wal\nrepo.db-shm\n")
    return { root, javelinDir, dbPath, db }
  },
  catch: effectError,
})

export const openRepository = (rootInput = process.cwd()): Effect.Effect<Repo, Error> => Effect.try({
  try: () => {
    const root = resolve(rootInput)
    const javelinDir = join(root, ".javelin")
    const dbPath = join(javelinDir, "repo.db")
    if (Bun.file(dbPath).size === 0) throw new Error(`Not a Javelin repository: ${root}`)
    const db = new Database(dbPath)
    db.exec("PRAGMA foreign_keys = ON;")
    return { root, javelinDir, dbPath, db }
  },
  catch: effectError,
})

const listWorkspaceFiles = async (root: string, current = root): Promise<string[]> => {
  const entries = await readdir(current, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    if (entry.isDirectory() && IGNORED_DIRS.has(entry.name)) continue
    if (entry.isFile() && !IGNORED_FILES.has(entry.name) && !isSecretFile(entry.name)) {
      files.push(join(current, entry.name))
      continue
    }
    if (entry.isDirectory()) files.push(...await listWorkspaceFiles(root, join(current, entry.name)))
  }
  return files
}

export const snapshotWorkspace = async (root: string): Promise<Map<string, FileSnapshot>> => {
  const paths = await listWorkspaceFiles(root)
  const snapshot = new Map<string, FileSnapshot>()
  for (const fullPath of paths) {
    const content = await readFile(fullPath)
    const path = relative(root, fullPath).split(sep).join("/")
    snapshot.set(path, { path, hash: hashBytes(content), content, size: content.byteLength })
  }
  return snapshot
}

const activeId = (repo: Repo, key: string) => repo.db.query("SELECT value FROM meta WHERE key = ?").get(key) as { value: string } | null

export const ensureSession = (repo: Repo, sessionId?: string, agent = "codex") => {
  const id = sessionId ?? activeId(repo, "active_session_id")?.value ?? randomUUID()
  repo.db.query("INSERT OR IGNORE INTO sessions (id, agent, started_at) VALUES (?, ?, ?)").run(id, agent, now())
  repo.db.query("INSERT OR REPLACE INTO meta (key, value) VALUES ('active_session_id', ?)").run(id)
  return id
}

export const ensureTurn = (repo: Repo, sessionId: string, turnId?: string, prompt = "") => {
  const id = turnId ?? randomUUID()
  repo.db.query("INSERT OR IGNORE INTO turns (id, session_id, prompt, started_at) VALUES (?, ?, ?, ?)").run(id, sessionId, redact(prompt), now())
  repo.db.query("INSERT OR REPLACE INTO meta (key, value) VALUES ('active_turn_id', ?)").run(id)
  return id
}

const parsePayload = (value: unknown): Record<string, unknown> => {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>
  return { value: typeof value === "string" ? redact(value) : value }
}

export const appendEvent = (repo: Repo, input: {
  kind: string
  sessionId?: string | null
  turnId?: string | null
  path?: string | null
  payload?: unknown
  occurredAt?: string
}) => {
  const payload = JSON.stringify(parsePayload(input.payload))
  const result = repo.db.query(`
    INSERT INTO events (session_id, turn_id, kind, path, payload_json, occurred_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(input.sessionId ?? null, input.turnId ?? null, input.kind, input.path ?? null, payload, input.occurredAt ?? now())
  return Number(result.lastInsertRowid)
}

export const recordPrompt = (repo: Repo, prompt: string, options: { sessionId?: string, turnId?: string, agent?: string } = {}) => {
  const sessionId = ensureSession(repo, options.sessionId, options.agent)
  const turnId = ensureTurn(repo, sessionId, options.turnId, prompt)
  const cleanPrompt = redact(prompt)
  repo.db.query("UPDATE turns SET prompt = ?, started_at = COALESCE(started_at, ?) WHERE id = ?").run(cleanPrompt, now(), turnId)
  appendEvent(repo, { kind: "prompt", sessionId, turnId, payload: { text: cleanPrompt } })
  return { sessionId, turnId }
}

export const recordResponse = (repo: Repo, response: string, options: { sessionId?: string, turnId?: string } = {}) => {
  const sessionId = ensureSession(repo, options.sessionId)
  const turnId = ensureTurn(repo, sessionId, options.turnId ?? activeId(repo, "active_turn_id")?.value)
  const cleanResponse = redact(response)
  repo.db.query("UPDATE turns SET response = ?, ended_at = ? WHERE id = ?").run(cleanResponse, now(), turnId)
  appendEvent(repo, { kind: "response", sessionId, turnId, payload: { text: cleanResponse } })
  return { sessionId, turnId }
}

export const recordTool = (repo: Repo, tool: string, payload: unknown, options: { sessionId?: string, turnId?: string } = {}) => {
  const sessionId = ensureSession(repo, options.sessionId)
  const turnId = ensureTurn(repo, sessionId, options.turnId ?? activeId(repo, "active_turn_id")?.value)
  appendEvent(repo, { kind: "tool", sessionId, turnId, payload: { tool, ...parsePayload(payload) } })
  return { sessionId, turnId }
}

const rootHash = (files: Map<string, FileSnapshot>) => hashText([...files.values()]
  .sort((a, b) => a.path.localeCompare(b.path))
  .map(file => `${file.path}\0${file.hash}`)
  .join("\n"))

export const captureWorkspace = async (repo: Repo, options: {
  sessionId?: string
  turnId?: string
  label?: string
  force?: boolean
} = {}): Promise<CaptureResult> => {
  const sessionId = options.sessionId ? ensureSession(repo, options.sessionId) : activeId(repo, "active_session_id")?.value
  const turnId = sessionId ? (options.turnId ?? activeId(repo, "active_turn_id")?.value) : undefined
  const beforeRows = repo.db.query("SELECT path, hash, size, content FROM files").all() as Array<{ path: string, hash: string, size: number, content: Buffer }>
  const before = new Map(beforeRows.map(row => [row.path, row]))
  const after = await snapshotWorkspace(repo.root)
  const changes: Array<{ kind: string, path: string, snapshot?: FileSnapshot, previous?: { hash: string } }> = []

  for (const [path, snapshot] of after) {
    const old = before.get(path)
    if (!old) changes.push({ kind: "file.created", path, snapshot })
    else if (old.hash !== snapshot.hash) changes.push({ kind: "file.modified", path, snapshot, previous: old })
  }
  for (const [path, old] of before) {
    if (!after.has(path)) changes.push({ kind: "file.deleted", path, previous: old })
  }

  if (changes.length === 0 && !options.force) return { checkpointId: null, changed: 0, created: 0, modified: 0, deleted: 0, files: after.size }

  let checkpointId: string | null = null
  let created = 0
  let modified = 0
  let deleted = 0
  const transaction = repo.db.transaction(() => {
    for (const change of changes) {
      const sequence = appendEvent(repo, {
        kind: change.kind,
        sessionId,
        turnId,
        path: change.path,
        payload: {
          beforeHash: change.previous?.hash ?? null,
          afterHash: change.snapshot?.hash ?? null,
          size: change.snapshot?.size ?? 0,
        },
      })
      if (change.snapshot) {
        const version = repo.db.query(`
          INSERT INTO file_versions (path, hash, size, content, event_sequence, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(change.path, change.snapshot.hash, change.snapshot.size, change.snapshot.content, sequence, now())
        const versionId = Number(version.lastInsertRowid)
        repo.db.query("UPDATE events SET file_version_id = ? WHERE sequence = ?").run(versionId, sequence)
        repo.db.query(`
          INSERT INTO files (path, hash, size, content, updated_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(path) DO UPDATE SET hash = excluded.hash, size = excluded.size, content = excluded.content, updated_at = excluded.updated_at
        `).run(change.path, change.snapshot.hash, change.snapshot.size, change.snapshot.content, now())
      } else {
        repo.db.query("DELETE FROM files WHERE path = ?").run(change.path)
      }
      if (change.kind === "file.created") created++
      if (change.kind === "file.modified") modified++
      if (change.kind === "file.deleted") deleted++
    }
    checkpointId = randomUUID()
    const checkpointRow = repo.db.query("SELECT COALESCE(MAX(sequence), 0) AS sequence FROM events").get() as { sequence: number }
    const checkpointSequence = Number(checkpointRow.sequence)
    repo.db.query(`
      INSERT INTO checkpoints (id, session_id, turn_id, event_sequence, root_hash, label, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(checkpointId, sessionId ?? null, turnId ?? null, checkpointSequence, rootHash(after), options.label ?? null, now())
    for (const snapshot of after.values()) {
      repo.db.query(`
        INSERT INTO checkpoint_files (checkpoint_id, path, hash, size, content)
        VALUES (?, ?, ?, ?, ?)
      `).run(checkpointId, snapshot.path, snapshot.hash, snapshot.size, snapshot.content)
    }
    appendEvent(repo, {
      kind: "checkpoint.created",
      sessionId,
      turnId,
      payload: { checkpointId, rootHash: rootHash(after), changed: changes.length, label: options.label ?? null },
    })
  })
  transaction()
  return { checkpointId, changed: changes.length, created, modified, deleted, files: after.size }
}

const safePath = (root: string, path: string) => {
  const resolved = resolve(root, path)
  if (resolved !== root && !resolved.startsWith(`${root}${sep}`)) throw new Error(`Unsafe path: ${path}`)
  return resolved
}

export const restoreCheckpoint = async (repo: Repo, checkpointId: string) => {
  const rows = repo.db.query("SELECT path, hash, content FROM checkpoint_files WHERE checkpoint_id = ? ORDER BY path").all(checkpointId) as Array<{ path: string, hash: string, content: Buffer }>
  if (rows.length === 0 && !(repo.db.query("SELECT id FROM checkpoints WHERE id = ?").get(checkpointId))) throw new Error(`Checkpoint not found: ${checkpointId}`)
  const current = repo.db.query("SELECT path FROM files").all() as Array<{ path: string }>
  for (const file of current) {
    if (!rows.some(row => row.path === file.path)) {
      await unlink(safePath(repo.root, file.path)).catch(() => undefined)
      repo.db.query("DELETE FROM files WHERE path = ?").run(file.path)
    }
  }
  for (const row of rows) {
    const target = safePath(repo.root, row.path)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, row.content)
    repo.db.query(`
      INSERT INTO files (path, hash, size, content, updated_at) VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(path) DO UPDATE SET hash = excluded.hash, size = excluded.size, content = excluded.content, updated_at = excluded.updated_at
    `).run(row.path, row.hash, row.content.byteLength, row.content, now())
  }
  const sessionId = activeId(repo, "active_session_id")?.value
  appendEvent(repo, { kind: "checkpoint.restored", sessionId, payload: { checkpointId, files: rows.length } })
  return { checkpointId, files: rows.length }
}

export const getSummary = (repo: Repo) => {
  const meta = repo.db.query("SELECT key, value FROM meta").all() as Array<{ key: string, value: string }>
  const metaMap = Object.fromEntries(meta.map(item => [item.key, item.value]))
  const files = repo.db.query("SELECT COUNT(*) AS count FROM files").get() as { count: number }
  const events = repo.db.query("SELECT COUNT(*) AS count FROM events").get() as { count: number }
  const sessions = repo.db.query("SELECT COUNT(*) AS count FROM sessions").get() as { count: number }
  const checkpoints = repo.db.query("SELECT COUNT(*) AS count FROM checkpoints").get() as { count: number }
  const latest = repo.db.query("SELECT id, root_hash, label, created_at FROM checkpoints ORDER BY created_at DESC LIMIT 1").get() as { id: string, root_hash: string, label: string | null, created_at: string } | null
  return {
    repositoryId: metaMap.repository_id,
    createdAt: metaMap.created_at,
    root: repo.root,
    files: Number(files.count),
    events: Number(events.count),
    sessions: Number(sessions.count),
    checkpoints: Number(checkpoints.count),
    latestCheckpoint: latest ? { id: latest.id, rootHash: latest.root_hash, label: latest.label, createdAt: latest.created_at } : null,
  }
}

export const listTimeline = (repo: Repo, limit = 500): TimelineEvent[] => {
  const rows = repo.db.query(`
    SELECT e.sequence, e.session_id AS sessionId, e.turn_id AS turnId, e.kind,
      e.path, e.file_version_id AS fileVersionId, e.payload_json AS payloadJson,
      e.occurred_at AS occurredAt, t.prompt, t.response
    FROM events e
    LEFT JOIN turns t ON t.id = e.turn_id
    ORDER BY e.sequence DESC
    LIMIT ?
  `).all(limit) as Array<Record<string, unknown>>
  return rows.map(row => {
    const payload = JSON.parse(String(row.payloadJson)) as Record<string, unknown>
    return {
      sequence: Number(row.sequence),
      sessionId: row.sessionId ? String(row.sessionId) : null,
      turnId: row.turnId ? String(row.turnId) : null,
      kind: String(row.kind),
      path: row.path ? String(row.path) : null,
      fileVersionId: row.fileVersionId ? Number(row.fileVersionId) : null,
      checkpointId: typeof payload.checkpointId === "string" ? payload.checkpointId : null,
      payload,
      occurredAt: String(row.occurredAt),
      prompt: row.prompt ? String(row.prompt) : null,
      response: row.response ? String(row.response) : null,
    }
  })
}

export const listCheckpoints = (repo: Repo) => repo.db.query(`
  SELECT c.id, c.session_id AS sessionId, c.turn_id AS turnId, c.event_sequence AS eventSequence,
    c.root_hash AS rootHash, c.label, c.created_at AS createdAt,
    (SELECT COUNT(*) FROM checkpoint_files cf WHERE cf.checkpoint_id = c.id) AS files
  FROM checkpoints c ORDER BY c.created_at DESC
`).all() as Array<Record<string, unknown>>

export const getCheckpointFile = (repo: Repo, checkpointId: string, path: string) => repo.db.query(`
  SELECT path, hash, size, content FROM checkpoint_files WHERE checkpoint_id = ? AND path = ?
`).get(checkpointId, path) as { path: string, hash: string, size: number, content: Buffer } | null

export const getCurrentFile = (repo: Repo, path: string) => repo.db.query("SELECT path, hash, size, content FROM files WHERE path = ?").get(path) as { path: string, hash: string, size: number, content: Buffer } | null

export const getFileChange = (repo: Repo, sequence: number) => {
  const event = repo.db.query("SELECT path, file_version_id AS fileVersionId FROM events WHERE sequence = ? AND kind LIKE 'file.%'").get(sequence) as { path: string, fileVersionId: number } | null
  if (!event?.path) return null
  const current = event.fileVersionId ? repo.db.query("SELECT hash, content FROM file_versions WHERE id = ?").get(event.fileVersionId) as { hash: string, content: Buffer } | null : null
  const previous = repo.db.query(`
    SELECT hash, content FROM file_versions
    WHERE path = ? AND (? IS NULL OR id < ?) ORDER BY id DESC LIMIT 1
  `).get(event.path, event.fileVersionId ?? null, event.fileVersionId ?? null) as { hash: string, content: Buffer } | null
  return {
    path: event.path,
    beforeHash: previous?.hash ?? null,
    afterHash: current?.hash ?? null,
    before: previous ? Buffer.from(previous.content).toString("utf8") : "",
    after: current ? Buffer.from(current.content).toString("utf8") : "",
    deleted: !current,
  }
}

export const recordHook = async (repo: Repo, raw: Record<string, unknown>) => {
  const eventName = String(raw.hook_event_name ?? raw.event ?? raw.type ?? "unknown")
  const sessionId = raw.session_id ? String(raw.session_id) : undefined
  const agent = raw.agent ? String(raw.agent) : "codex"
  const prompt = raw.prompt ?? raw.user_prompt ?? raw.input
  const turnId = raw.turn_id ? String(raw.turn_id) : undefined
  const payload = raw.raw_event && typeof raw.raw_event === "object" ? raw.raw_event : raw
  if (/sessionstart|session_start/i.test(eventName)) {
    const id = ensureSession(repo, sessionId, agent)
    appendEvent(repo, { kind: "session.started", sessionId: id, payload: { agent, eventName } })
    return { kind: "session.started", sessionId: id }
  }
  const currentSession = ensureSession(repo, sessionId, agent)
  if (/userpromptsubmit|prompt/i.test(eventName) && prompt) {
    const result = recordPrompt(repo, String(prompt), { sessionId: currentSession, turnId, agent })
    return { kind: "prompt", ...result }
  }
  if (/pretooluse|posttooluse|tool/i.test(eventName)) {
    const result = recordTool(repo, String(raw.tool_name ?? raw.tool ?? raw.name ?? "unknown"), payload, { sessionId: currentSession, turnId })
    const capture = /posttooluse/i.test(eventName)
      ? await captureWorkspace(repo, { sessionId: currentSession, turnId })
      : null
    return { kind: "tool", ...result, capture }
  }
  if (/stop|agentend|response/i.test(eventName)) {
    const response = raw.response ?? raw.last_message ?? raw.message
    const capture = await captureWorkspace(repo, { sessionId: currentSession, turnId })
    if (response) recordResponse(repo, String(response), { sessionId: currentSession, turnId })
    return { kind: "turn.completed", sessionId: currentSession, capture }
  }
  if (/sessionend|shutdown/i.test(eventName)) {
    repo.db.query("UPDATE sessions SET ended_at = ? WHERE id = ?").run(now(), currentSession)
    appendEvent(repo, { kind: "session.ended", sessionId: currentSession, payload: { eventName } })
    return { kind: "session.ended", sessionId: currentSession }
  }
  appendEvent(repo, { kind: "hook", sessionId: currentSession, turnId, payload: { eventName, data: payload } })
  return { kind: "hook", sessionId: currentSession }
}

const quoteShell = (value: string) => `'${value.replaceAll("'", "'\\''")}'`

export const installCodexHooks = async (repo: Repo) => {
  const codexDir = join(repo.root, ".codex")
  await mkdir(codexDir, { recursive: true })
  const hooksPath = join(codexDir, "hooks.json")
  let settings: Record<string, unknown> = {}
  try { settings = JSON.parse(await readFile(hooksPath, "utf8")) as Record<string, unknown> } catch { /* first install */ }
  const hooks = settings.hooks && typeof settings.hooks === "object" ? settings.hooks as Record<string, unknown> : {}
  const script = resolve(process.argv[1] ?? join(import.meta.dir, "cli.ts"))
  const command = `bun run ${quoteShell(script)} hook`
  const events = ["SessionStart", "UserPromptSubmit", "PreToolUse", "PostToolUse", "Stop", "SessionEnd", "PreCompact"]
  for (const event of events) {
    const existing = Array.isArray(hooks[event]) ? hooks[event] as Array<Record<string, unknown>> : []
    const kept = existing.filter(item => !JSON.stringify(item).includes("jv hook") && !JSON.stringify(item).includes("cli.ts' hook"))
    hooks[event] = [...kept, { matcher: "", hooks: [{ type: "command", command, timeout: 2 }] }]
  }
  settings.hooks = hooks
  await writeFile(hooksPath, `${JSON.stringify(settings, null, 2)}\n`)
  const configPath = join(codexDir, "config.toml")
  let config = ""
  try { config = await readFile(configPath, "utf8") } catch { /* first install */ }
  if (!/codex_hooks\s*=\s*true/.test(config)) {
    config = `${config.trim()}\n\n[features]\ncodex_hooks = true\n`.trimStart()
    await writeFile(configPath, `${config}\n`)
  }
  return { hooksPath, configPath, command }
}

export const closeRepository = (repo: Repo) => repo.db.close()

export const effect = <A>(operation: () => Promise<A> | A): Effect.Effect<A, Error> => Effect.tryPromise({
  try: async () => operation(),
  catch: effectError,
})
