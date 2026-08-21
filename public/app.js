const state = { events: [], filter: "all", selected: null }
const $ = selector => document.querySelector(selector)
const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]))
const kindLabel = kind => kind.replace("file.", "").replace(".", " ")
const time = value => new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
const eventClass = kind => kind.startsWith("file.") ? "file" : kind.includes("checkpoint") ? "checkpoint" : kind === "prompt" ? "prompt" : "context"
const showToast = message => { const toast = $("#toast"); toast.textContent = message; toast.classList.add("show"); setTimeout(() => toast.classList.remove("show"), 2600) }

async function getJson(path, options) {
  const response = await fetch(path, options)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`)
  return data
}

async function load() {
  const [summary, events] = await Promise.all([getJson("/api/summary"), getJson("/api/timeline")])
  state.events = events
  $("#repo-path").textContent = summary.root
  $("#stats").innerHTML = [["Files", summary.files], ["Events", summary.events], ["Checkpoints", summary.checkpoints], ["Sessions", summary.sessions]].map(([name, value]) => `<div class="stat"><span>${name}</span><strong>${value}</strong></div>`).join("")
  $("#event-count").textContent = `${events.length} events`
  renderTimeline()
  if (state.selected !== null) selectEvent(state.selected)
}

function filteredEvents() {
  return state.events.filter(event => state.filter === "all" || (state.filter === "file" ? event.kind.startsWith("file.") : state.filter === "checkpoint" ? event.kind.includes("checkpoint") : event.kind === state.filter))
}

function renderTimeline() {
  const events = filteredEvents()
  if (!events.length) { $("#timeline").innerHTML = `<div class="empty-list">No matching events yet.<br />Run <code>jv capture</code> or send a Codex prompt.</div>`; return }
  $("#timeline").innerHTML = events.map(event => {
    const label = event.path || (event.kind === "prompt" ? (event.payload.text || "Prompt").slice(0, 72) : kindLabel(event.kind))
    return `<button class="timeline-row ${state.selected === event.sequence ? "selected" : ""}" data-sequence="${event.sequence}"><span class="dot ${eventClass(event.kind)}"></span><span class="row-body"><span class="row-title">${escapeHtml(label)}</span><span class="row-meta"><span>${escapeHtml(kindLabel(event.kind))}</span><time>${time(event.occurredAt)}</time><span class="sequence">#${event.sequence}</span></span></span></button>`
  }).join("")
  document.querySelectorAll(".timeline-row").forEach(row => row.addEventListener("click", () => selectEvent(Number(row.dataset.sequence))))
}

function selectEvent(sequence) {
  const event = state.events.find(item => item.sequence === sequence)
  if (!event) return
  state.selected = sequence
  $("#detail-title").textContent = event.path || kindLabel(event.kind)
  $("#detail-kind").textContent = kindLabel(event.kind)
  const sections = []
  if (event.prompt) sections.push(`<section class="detail-section"><h3>Prompt</h3><p>${escapeHtml(event.prompt)}</p></section>`)
  if (event.response) sections.push(`<section class="detail-section"><h3>Agent response</h3><p>${escapeHtml(event.response)}</p></section>`)
  if (event.path) sections.push(`<section class="detail-section"><h3>Code plane</h3><p>${escapeHtml(event.path)}</p><p><button class="file-link" data-file="${escapeHtml(event.path)}">View current file ↗</button></p></section>`)
  if (event.kind.startsWith("file.")) sections.push(`<section class="detail-section"><h3>File change</h3><p><button class="file-link" data-change="${event.sequence}">View before / after diff ↗</button></p></section>`)
  if (event.checkpointId) sections.push(`<section class="detail-section"><h3>Checkpoint</h3><p><button class="button primary" data-restore="${escapeHtml(event.checkpointId)}">Restore code state</button></p></section>`)
  sections.push(`<section class="detail-section"><h3>Event payload</h3><pre>${escapeHtml(JSON.stringify(event.payload, null, 2))}</pre></section>`)
  sections.push(`<section class="detail-section"><h3>Linkage</h3><pre>${escapeHtml(JSON.stringify({ sequence: event.sequence, sessionId: event.sessionId, turnId: event.turnId, checkpointId: event.checkpointId, occurredAt: event.occurredAt }, null, 2))}</pre></section>`)
  $("#detail").classList.remove("empty")
  $("#detail").innerHTML = `<div class="detail-grid">${sections.join("")}</div>`
  $(".file-link")?.addEventListener("click", () => showFile(event.path))
  $("[data-change]")?.addEventListener("click", () => showChange(event.sequence))
  $("[data-restore]")?.addEventListener("click", () => restore(event.checkpointId))
  renderTimeline()
}

async function showFile(path) {
  try {
    const file = await getJson(`/api/file?path=${encodeURIComponent(path)}`)
    const section = document.createElement("section")
    section.className = "detail-section"
    section.innerHTML = `<h3>${escapeHtml(path)} · ${escapeHtml(file.hash.slice(0, 12))}</h3><pre>${escapeHtml(file.binary ? "[binary file]" : file.text)}</pre>`
    $("#detail").querySelector(".detail-grid").prepend(section)
  } catch (error) { showToast(error.message) }
}

async function showChange(sequence) {
  try {
    const change = await getJson(`/api/change?sequence=${sequence}`)
    const before = change.before ? change.before.split("\n").map(line => `<span class="diff-old">- ${escapeHtml(line)}</span>`).join("\n") : "(file did not exist)"
    const after = change.after ? change.after.split("\n").map(line => `<span class="diff-new">+ ${escapeHtml(line)}</span>`).join("\n") : "(file deleted)"
    const section = document.createElement("section")
    section.className = "detail-section"
    section.innerHTML = `<h3>${escapeHtml(change.path)} · before / after</h3><pre class="diff"><strong>Before</strong>\n${before}\n\n<strong>After</strong>\n${after}</pre>`
    $("#detail").querySelector(".detail-grid").prepend(section)
  } catch (error) { showToast(error.message) }
}

async function restore(checkpointId) {
  if (!window.confirm("Restore this checkpoint? Current tracked files will change.")) return
  try {
    await getJson("/api/restore", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ checkpointId }) })
    showToast("Checkpoint restored")
    await load()
  } catch (error) { showToast(error.message) }
}

document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => { document.querySelectorAll(".filter").forEach(item => item.classList.remove("active")); button.classList.add("active"); state.filter = button.dataset.filter; renderTimeline() }))
$("#refresh").addEventListener("click", () => load().catch(error => showToast(error.message)))
$("#capture").addEventListener("click", async () => { try { const result = await getJson("/api/capture", { method: "POST" }); showToast(result.changed ? `Checkpoint created · ${result.changed} file changes` : "No file changes found"); await load() } catch (error) { showToast(error.message) } })
load().catch(error => { $("#timeline").innerHTML = `<div class="empty-list">${escapeHtml(error.message)}</div>` })
