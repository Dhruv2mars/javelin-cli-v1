const state = { events: [], filter: "all", selected: null }
const $ = selector => document.querySelector(selector)
const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]))
const kindLabel = kind => kind.replace("file.", "").replace(".", " ")
const time = value => new Date(value).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
const eventClass = kind => kind.startsWith("file.") ? "file" : kind.includes("checkpoint") ? "checkpoint" : kind === "prompt" ? "prompt" : "context"
const showToast = message => { const toast = $("#toast"); toast.textContent = message; toast.classList.add("show"); setTimeout(() => toast.classList.remove("show"), 2600) }
const refreshButton = $("#refresh")
const captureButton = $("#capture")
const defaultButtonMarkup = new WeakMap()
const rememberButton = button => { if (button && !defaultButtonMarkup.has(button)) defaultButtonMarkup.set(button, button.innerHTML) }
const setActionState = (button, stateName, label) => {
  if (!button) return
  rememberButton(button)
  button.dataset.state = stateName
  button.disabled = stateName === "busy" || stateName === "disabled"
  button.setAttribute("aria-busy", stateName === "busy" ? "true" : "false")
  if (stateName === "busy") {
    button.replaceChildren()
    const spinner = document.createElement("span")
    spinner.className = "button-spinner"
    spinner.setAttribute("aria-hidden", "true")
    button.append(spinner, document.createTextNode(label || "Working…"))
  } else if (stateName === "success" || stateName === "error" || stateName === "disabled") {
    button.textContent = label || (stateName === "success" ? "Saved" : stateName === "error" ? "Retry" : "Unavailable")
  } else {
    button.innerHTML = defaultButtonMarkup.get(button) || label || "Retry"
  }
}
const markSuccess = (button, label) => { setActionState(button, "success", label); setTimeout(() => { if (button?.dataset.state === "success") setActionState(button, "idle") }, 1800) }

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
  $("#stats").innerHTML = [["Files", summary.files], ["Events", summary.events], ["Checkpoints", summary.checkpoints], ["Sessions", summary.sessions]].map(([name, value]) => `<div class="metric"><dt>${name}</dt><dd>${value}</dd></div>`).join("")
  $("#event-count").textContent = `${events.length} events`
  renderTimeline()
  if (state.selected !== null) selectEvent(state.selected)
}

function filteredEvents() {
  return state.events.filter(event => state.filter === "all" || (state.filter === "file" ? event.kind.startsWith("file.") : state.filter === "checkpoint" ? event.kind.includes("checkpoint") : event.kind === state.filter))
}

function renderTimeline() {
  const events = filteredEvents()
  if (!events.length) { $("#timeline").innerHTML = `<div class="empty-list">No matching events yet.<br />Send a Codex prompt or capture a checkpoint.</div>`; return }
  $("#timeline").innerHTML = events.map(event => {
    const label = event.path || (event.kind === "prompt" ? (event.payload.text || "Prompt").slice(0, 72) : kindLabel(event.kind))
    const labelText = `${kindLabel(event.kind)} ${label} ${time(event.occurredAt)} #${event.sequence}`
    return `<button class="timeline-row ${state.selected === event.sequence ? "selected" : ""}" data-sequence="${event.sequence}" aria-label="${escapeHtml(labelText)}"><span class="row-marker ${eventClass(event.kind)}" aria-hidden="true"><span></span></span><span class="row-body"><span class="row-top"><span class="row-sequence">#${event.sequence}</span><span class="row-kind">${escapeHtml(kindLabel(event.kind))}</span><time>${time(event.occurredAt)}</time></span><span class="row-title">${escapeHtml(label)}</span></span></button>`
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
  if (event.path) sections.push(`<section class="detail-section"><h3>Code plane</h3><p>${escapeHtml(event.path)}</p><button class="file-link" type="button" data-file="${escapeHtml(event.path)}">Open current file</button></section>`)
  if (event.kind.startsWith("file.")) sections.push(`<section class="detail-section"><h3>File change</h3><button class="file-link" type="button" data-change="${event.sequence}">Open before / after diff</button></section>`)
  if (event.checkpointId) sections.push(`<section class="detail-section"><h3>Checkpoint</h3><button class="button primary" type="button" data-restore="${escapeHtml(event.checkpointId)}">Restore this code state</button></section>`)
  sections.push(`<section class="detail-section"><h3>Event payload</h3><pre>${escapeHtml(JSON.stringify(event.payload, null, 2))}</pre></section>`)
  sections.push(`<section class="detail-section"><h3>Linkage</h3><pre>${escapeHtml(JSON.stringify({ sequence: event.sequence, sessionId: event.sessionId, turnId: event.turnId, checkpointId: event.checkpointId, occurredAt: event.occurredAt }, null, 2))}</pre></section>`)
  $("#detail").classList.remove("empty")
  $("#detail").innerHTML = `<div class="detail-grid"><div class="detail-intro"><strong>${escapeHtml(new Date(event.occurredAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }))}</strong><span>event #${event.sequence}</span></div>${sections.join("")}</div>`
  $(".file-link")?.addEventListener("click", () => showFile(event.path))
  $("[data-change]")?.addEventListener("click", () => showChange(event.sequence))
  const restoreButton = $("[data-restore]")
  rememberButton(restoreButton)
  restoreButton?.addEventListener("click", () => restore(event.checkpointId))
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
  const restoreButton = document.querySelector(`[data-restore="${checkpointId}"]`)
  setActionState(restoreButton, "busy", "Restoring…")
  try {
    await getJson("/api/restore", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ checkpointId }) })
    await load()
    markSuccess(document.querySelector(`[data-restore="${checkpointId}"]`), "Restored")
    showToast("Checkpoint restored")
  } catch (error) {
    setActionState(restoreButton, "error", "Retry restore")
    showToast(`Restore failed. ${error.message}`)
  }
}

document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => { document.querySelectorAll(".filter").forEach(item => { item.classList.remove("active"); item.setAttribute("aria-pressed", "false") }); button.classList.add("active"); button.setAttribute("aria-pressed", "true"); state.filter = button.dataset.filter; renderTimeline() }))
refreshButton.addEventListener("click", async () => {
  setActionState(refreshButton, "busy", "Refreshing…")
  try {
    await load()
    markSuccess(refreshButton, "Ledger refreshed")
    showToast("Ledger refreshed")
  } catch (error) {
    setActionState(refreshButton, "error", "Retry ledger")
    showToast(`Refresh failed. ${error.message}`)
  }
})
captureButton.addEventListener("click", async () => {
  setActionState(captureButton, "busy", "Capturing…")
  try {
    const result = await getJson("/api/capture", { method: "POST" })
    await load()
    markSuccess(captureButton, "Checkpoint saved")
    showToast(result.changed ? `Checkpoint created · ${result.changed} file changes` : "No file changes found")
  } catch (error) {
    setActionState(captureButton, "error", "Retry capture")
    showToast(`Capture failed. ${error.message}`)
  }
})

setActionState(refreshButton, "busy", "Loading ledger…")
setActionState(captureButton, "disabled", "Waiting for ledger…")
$("#timeline").innerHTML = `<div class="empty-list">Loading repository ledger…</div>`
load().then(() => {
  setActionState(refreshButton, "idle")
  setActionState(captureButton, "idle")
}).catch(error => {
  setActionState(refreshButton, "error", "Retry ledger")
  setActionState(captureButton, "disabled", "Unavailable")
  $("#timeline").innerHTML = `<div class="empty-list">${escapeHtml(error.message)}<br />Use Retry ledger to try again.</div>`
})
