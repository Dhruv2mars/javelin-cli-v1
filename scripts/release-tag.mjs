import { readFile } from "node:fs/promises"

const packageJson = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"))
const tag = `v${packageJson.version}`

if (process.argv.includes("--print")) {
  console.log(tag)
  process.exit(0)
}

console.error(`Refusing implicit tag creation. Expected tag: ${tag}`)
console.error(`Run: git tag -a ${tag} -m "Release ${tag}"`)
process.exit(1)
