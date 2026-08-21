import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { Repo } from "./domain"
import {
  captureWorkspace,
  getCheckpointFile,
  getCurrentFile,
  getFileChange,
  getSummary,
  listCheckpoints,
  listTimeline,
  recordHook,
  restoreCheckpoint,
} from "./domain"

const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
})

const textResponse = (data: string, type: string) => new Response(data, { headers: { "content-type": type } })

const html = async (repo: Repo) => readFile(join(import.meta.dir, "../public/index.html"), "utf8")

const textContent = (content: Buffer) => {
  const bytes = Buffer.from(content)
  const text = bytes.toString("utf8")
  const binary = text.includes("\uFFFD") || bytes.subarray(0, 2048).includes(0)
  return { binary, text: binary ? null : text }
}

export const startServer = async (repo: Repo, port = 4242) => {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(request) {
      const url = new URL(request.url)
      try {
        if (url.pathname === "/") return textResponse(await html(repo), "text/html; charset=utf-8")
        if (url.pathname === "/styles.css") return new Response(Bun.file(join(import.meta.dir, "../public/styles.css")), { headers: { "content-type": "text/css; charset=utf-8" } })
        if (url.pathname === "/app.js") return new Response(Bun.file(join(import.meta.dir, "../public/app.js")), { headers: { "content-type": "text/javascript; charset=utf-8" } })
        if (url.pathname === "/api/summary") return jsonResponse(getSummary(repo))
        if (url.pathname === "/api/timeline") return jsonResponse(listTimeline(repo))
        if (url.pathname === "/api/checkpoints") return jsonResponse(listCheckpoints(repo))
        if (url.pathname === "/api/file") {
          const path = url.searchParams.get("path") ?? ""
          const checkpoint = url.searchParams.get("checkpoint")
          const row = checkpoint ? getCheckpointFile(repo, checkpoint, path) : getCurrentFile(repo, path)
          if (!row) return jsonResponse({ error: "File not found" }, 404)
          return jsonResponse({ ...row, ...textContent(row.content), content: undefined })
        }
        if (url.pathname === "/api/change") {
          const sequence = Number(url.searchParams.get("sequence"))
          if (!Number.isInteger(sequence)) return jsonResponse({ error: "sequence required" }, 400)
          const change = getFileChange(repo, sequence)
          if (!change) return jsonResponse({ error: "File change not found" }, 404)
          return jsonResponse(change)
        }
        if (url.pathname === "/api/capture" && request.method === "POST") return jsonResponse(await captureWorkspace(repo, { force: true }))
        if (url.pathname === "/api/hook" && request.method === "POST") return jsonResponse(await recordHook(repo, await request.json() as Record<string, unknown>))
        if (url.pathname === "/api/restore" && request.method === "POST") {
          const body = await request.json() as { checkpointId?: string }
          if (!body.checkpointId) return jsonResponse({ error: "checkpointId required" }, 400)
          return jsonResponse(await restoreCheckpoint(repo, body.checkpointId))
        }
        return new Response("Not found", { status: 404 })
      } catch (error) {
        return jsonResponse({ error: error instanceof Error ? error.message : String(error) }, 500)
      }
    },
  })
  console.log(`Javelin viewer running at http://${server.hostname}:${server.port}`)
  console.log(`Repository: ${repo.root}`)
  await new Promise<void>(() => undefined)
}
