#!/usr/bin/env node
import { spawnSync } from "node:child_process"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const packageRoot = dirname(dirname(fileURLToPath(import.meta.url)))
const cli = join(packageRoot, "src", "cli.ts")
const bun = process.env.JAVELIN_BUN || "bun"
const result = spawnSync(bun, [cli, ...process.argv.slice(2)], { stdio: "inherit" })

if (result.error) {
  console.error("jv requires Bun >= 1.3.0. Install Bun: https://bun.sh")
  process.exit(1)
}

process.exit(result.status ?? 1)
