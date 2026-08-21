---
name: Javelin Repository Record
description: A local evidence-room timeline for code, agent context, and exact restoreable state.
colors:
  paper: "#f1eee6"
  surface: "#faf9f4"
  surface-quiet: "#e8e5dc"
  surface-hot: "#f7e9e2"
  ink: "#151a1d"
  ink-soft: "#3f484b"
  muted: "#5f6866"
  faint: "#616b66"
  line: "#d7d5cc"
  line-strong: "#bcbeb7"
  coral: "#e85d43"
  coral-dark: "#a83f2e"
  blue: "#2e58c9"
  green: "#2f775f"
  amber: "#bb6a23"
  violet: "#8156a9"
typography:
  display:
    fontFamily: 'Georgia, "Times New Roman", serif'
    fontSize: "clamp(46px, 7vw, 92px)"
    fontWeight: 500
    lineHeight: 0.91
    letterSpacing: "-0.03em"
  headline:
    fontFamily: 'Avenir Next, Helvetica Neue, system-ui, sans-serif'
    fontSize: "22px"
    fontWeight: 780
    lineHeight: 1
    letterSpacing: "-0.02em"
  title:
    fontFamily: 'Avenir Next, Helvetica Neue, system-ui, sans-serif'
    fontSize: "13px"
    fontWeight: 720
    lineHeight: 1.35
  body:
    fontFamily: 'Avenir Next, Helvetica Neue, system-ui, sans-serif'
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: 'Avenir Next, Helvetica Neue, system-ui, sans-serif'
    fontSize: "10px"
    fontWeight: 750
    lineHeight: 1
    letterSpacing: "0.12em"
  button:
    fontFamily: 'Avenir Next, Helvetica Neue, system-ui, sans-serif'
    fontSize: "11px"
    fontWeight: 780
    lineHeight: 1
  mono:
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace'
    fontSize: "12px"
    lineHeight: 1.6
rounded:
  control: "3px"
  panel: "4px"
  pill: "999px"
  circle: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  panel: "24px"
  hero: "60px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "10px 13px"
  button-primary-hover:
    backgroundColor: "{colors.coral-dark}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "10px 13px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "10px 13px"
  button-ghost-hover:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "10px 13px"
  filter-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.button}"
    rounded: "{rounded.control}"
    padding: "7px 9px"
  count-pill:
    backgroundColor: "transparent"
    textColor: "{colors.ink-soft}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "6px 8px"
  evidence-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
  timeline-row:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    padding: "15px 12px 15px 4px"
  timeline-row-selected:
    backgroundColor: "{colors.surface-hot}"
    textColor: "{colors.coral-dark}"
    typography: "{typography.title}"
    padding: "15px 12px 15px 4px"

---

# Design System: Javelin Repository Record

## Overview

**Creative North Star: "The Forensic Evidence Room"**

Javelin is a local record rendered like a quiet evidence room: warm paper, black ink, thin ruled lines, and small color stamps that classify what happened. The page leads with a proof statement, then moves into a numbered chain-of-custody rail and a flat exhibit record. It is an inspection surface, not a generic analytics dashboard.

The mood is editorial and forensic. Serif headlines provide authority, compact sans labels keep the ledger scannable, and monospace values expose machine facts. Saturated accents are scarce and functional. Empty, loading, and error states state what is actually present; no decorative activity is implied.

**Key Characteristics:**

- A warm paper canvas with a narrow black top rule and ruled separators.
- A two-plane evidence workspace: numbered timeline rail on the left, flat exhibit detail on the right.
- Signal red for action and selection; cobalt, green, amber, and violet as small semantic stamps.
- No ornamental shadows, gradients, or glass effects; depth comes from ink, borders, and tonal paper shifts.

### Implementation boundaries

This is a vanilla HTML/CSS/ES-module viewer. Preserve the existing root custom properties and the semantic DOM structure when extending it; new visual patterns should be expressible in the same CSS token vocabulary. The view is local-only and its visible evidence is supplied by `/api/summary`, `/api/timeline`, `/api/file`, `/api/change`, `/api/capture`, and `/api/restore`. Do not add cloud-dependent affordances, invented activity, or a new component framework to the visual layer.

## Colors

The palette is a restrained paper-and-ink foundation with a red action signal and four small category stamps. Every accent should read as a mark on a record, not as a competing surface color.

### Primary

- **Signal Red** (`{colors.coral}`): the main visual signal for the hero note, selected timeline titles, exhibit flags, and the checkpoint action's hover state.
- **Deep Signal Red** (`{colors.coral-dark}`): the legible, darker red for selected titles, error states, and action hover treatments.

### Secondary

- **Cobalt Stamp** (`{colors.blue}`): focus rings, file links, and the neutral/context event marker. It is the clearest interaction affordance after ink.

### Tertiary

- **Ledger Green** (`{colors.green}`): live repository status, prompt markers, and successful action feedback.
- **Amber File Mark** (`{colors.amber}`): file-event markers in the timeline.
- **Violet Checkpoint Mark** (`{colors.violet}`): checkpoint-event markers in the timeline.

### Neutral

- **Warm Paper** (`{colors.paper}`): the page canvas, selection text, and the quiet material base.
- **Record Surface** (`{colors.surface}`): panel and button-hover surface; it should feel like a clean sheet placed on the paper.
- **Quiet Surface** (`{colors.surface-quiet}`): timeline-row hover only.
- **Hot Surface** (`{colors.surface-hot}`): selected timeline row only; it is a tonal cue, not a general card background.
- **Black Ink** (`{colors.ink}`): primary text, code blocks, top rule, primary actions, and toast.
- **Soft Ink** (`{colors.ink-soft}`): supporting copy, repository path, and secondary controls.
- **Muted Label** (`{colors.muted}`): uppercase metadata and supporting text.
- **Faint Meta** (`{colors.faint}`): sequence and low-priority metadata.
- **Rule Line** (`{colors.line}`) and **Strong Rule Line** (`{colors.line-strong}`): the one-pixel ledger grammar.

### Named Rules

**The Signal Scarcity Rule.** Keep red for action, selection, and evidence flags. Do not wash whole surfaces in the accent.

**The Category Stamp Rule.** Event colors identify type through small markers; the page remains paper-and-ink even when the ledger is busy.

## Typography

**Display Font:** Georgia (with Times New Roman fallback)

**Body Font:** Avenir Next (with Helvetica Neue, system-ui, and system fallbacks)

**Label/Mono Font:** Avenir Next for labels; `ui-monospace`, SFMono-Regular, and Menlo for paths, sequences, timestamps, payloads, and diffs.

**Character:** The serif/sans pairing feels like a printed case file with a precise instrument panel attached. Headlines and numeric totals carry editorial weight; utility copy stays compact, assertive, and easy to scan.

### Hierarchy

- **Display** (500, `clamp(46px, 7vw, 92px)`, `0.91` line-height): the single hero promise, with balanced wrapping and tight tracking.
- **Headline** (780, `22px`, `1` line-height): panel titles such as Timeline and Choose an event.
- **Title** (720, `13px`, `1.35` line-height): event names and compact exhibit labels.
- **Body** (400, `16px`, `1.55` line-height): the hero lede and explanatory copy; keep the lede narrow enough to remain a short statement.
- **Label** (750, `10px`, `0.12em` tracking, uppercase): section tags, counts, timestamps, status labels, and the evidence-room filing language.
- **Code / metadata** (12px mono, `1.6` line-height): paths, payloads, file contents, and diff records; preserve whitespace and allow long values to wrap.

### Named Rules

**The Two-Voice Rule.** Use serif for the promise and high-salience numeric evidence; use sans for controls and prose; use mono when the value is a repository fact.

**The Quiet Label Rule.** Uppercase utility labels may be tracked and muted. Never apply that treatment to the hero sentence or explanatory body copy.

## Layout

The page is a centered desktop record with a wide but bounded reading field. The shell uses `min(1480px, calc(100% - 72px))`, starts below a 32px top inset, and keeps 24px of bottom breathing room. A fixed 8px ink rule at the viewport top establishes the page as a document.

The top bar is a single ruled row with the Javelin mark on the left and repository status plus actions on the right. The hero uses a two-column `1.1fr / 0.9fr` grid with a generous gap; the promise sits above the four-column summary strip. The evidence workspace follows with a left timeline rail and a wider right exhibit (`0.82fr / 1.18fr`) separated by 20px. Each panel has a 640px desktop minimum; the timeline and detail content scroll or grow inside a 560px working region.

The spacing rhythm is compact inside records (4px, 8px, 12px, 16px, 20px, and 24px steps) and expansive around the promise. The timeline keeps a 1px spine near its left edge, 34px for the marker column, and 15px vertical row padding. Keep separators continuous so the event order reads as one chain.

Responsive behavior is structural, not decorative:

- At `1050px` and below, the top-bar utility block stacks, the hero becomes one column, and the workspace keeps two narrower columns.
- At `760px` and below, the shell narrows to `calc(100% - 32px)` with a 620px cap, the top bar stacks fully, actions become equal-width, and the workspace becomes one column. The timeline working height caps at 390px and the exhibit keeps a 420px minimum.
- At `480px` and below, the shell uses `calc(100% - 24px)`, the summary becomes a two-by-two grid, headings and detail padding tighten, and the footer stacks. The mobile display clamp is `clamp(50px, 14vw, 72px)`.

Use smooth scrolling and the existing reduced-motion override. Never solve small screens by hiding the ledger or replacing the exhibit with a generic card list.

## Elevation & Depth

This is a flat, ruled system. There are no box shadows in the current implementation. Panels sit on the paper through a strong one-pixel boundary, hover and selection use quiet tonal shifts, and code blocks become solid ink exhibits. The black top rule, separator hierarchy, and the timeline spine provide structure without simulated light.

### Named Rules

**The Flat-By-Default Rule.** Surfaces are flat at rest. State may shift tone or ink, but never introduce a floating card shadow.

**The Rule-Over-Glow Rule.** Use a one-pixel line or a deliberate tonal change before reaching for any decorative depth effect.

## Shapes

The form language is nearly square and editorial. Controls, marks, links, toasts, and the skip link use a restrained 3px radius; panels use 4px. Counts and evidence-kind pills are the only fully rounded silhouette (`999px`), while timeline markers and the empty-state marker are true circles. Borders are one pixel, clipping is used on panels and code surfaces, and no component uses a soft card shadow.

Keep the black `JV` mark as a compact 34px square with a 1px ink border and red fill. The timeline spine and circular markers should remain visibly separate from row backgrounds so the chain-of-custody geometry survives selection and hover.

## Components

### Navigation & identity

The top bar is a document masthead, not an app chrome band. The `JV` square, Javelin wordmark, repository `local / live` label, green live dot, truncated mono path, and two compact actions share one ruled baseline on desktop. On smaller screens the utility stack follows the brand and the two actions expand equally. The skip link is visually hidden until keyboard focus and uses ink on paper.

### Buttons

Buttons are compact, tactile filing controls with a 3px radius, 1px border treatment, and a small upward response.

- **Primary:** black ink on warm paper, with 10px × 13px padding and a small inline icon where the action is a checkpoint. On hover it becomes deep signal red and moves up 1px; on active it returns to rest.
- **Ghost:** transparent at rest with a strong line and soft-ink text. Hover adds the record-surface fill, ink text, and an ink border.
- **Focus:** every button gets a 2px cobalt outline with a 3px offset using `:focus-visible`.
- **Busy:** replace the label with a 12px spinner and a working label, set `aria-busy`, disable the control, and remove transform movement.
- **Success / error / unavailable:** use ledger green, deep signal red, or reduced-opacity ink states respectively. Refresh and capture begin in loading/unavailable states until the ledger resolves; restore follows the same busy/success/error grammar.

### Filters & chips

Timeline filters are a compact horizontal control row with transparent borders at rest. The active filter is filled with ink and uses paper text; hover adds a rule and darkens the label. Event counts and detail-kind labels are outlined pills with a 999px radius and 6px × 8px padding. The detail-kind pill uses the red border to connect the exhibit back to the selected event.

### Timeline rows

The timeline row is the signature navigation primitive: a full-width button split into a 34px marker column and a flexible evidence column. Rows have 15px vertical padding, 1px rule separators, sequence numbers in mono, uppercase event kinds, and a one-line ellipsized title. Hover uses the quiet surface; selection uses the hot surface and deep signal-red title. The marker ring and inner dot encode context (cobalt), prompt (green), file (amber), and checkpoint (violet). Preserve keyboard focus and the `aria-label` assembled from kind, label, time, and sequence.

### Cards / containers

Panels are flat record containers: record surface background, 1px strong rule, 4px corners, and overflow clipping. Panel headings are 77px minimum with a 1px lower rule and 23px / 24px / 20px inset padding. The left timeline and right exhibit are peers, not nested cards; do not add a second card layer around individual rows.

### Detail exhibit

The exhibit is a flat sequence of ruled sections. Its intro pairs a local date/time with the event number. Sections expose Prompt, Agent response, Code plane, File change, Checkpoint, Event payload, and Linkage as they exist. Section labels are uppercase muted metadata; content is ink body copy or a dark mono preformatted block. File and diff actions are outlined cobalt links; restore is a primary ink button with confirmation before mutation.

### Empty, loading & feedback states

The first exhibit view centers an `Awaiting selection` flag, a 54px outlined circle with a 13px red ring, and a short honest explanation. Loading and no-match lists use compact centered text and tell the user what action creates evidence. Toasts are fixed bottom-right ink notices with a short slide/fade, never a modal substitute. Errors retain a retry affordance and explain the failed operation; they do not fabricate an event.

### Evidence workspace

The whole composition is the product signature: a numbered chain-of-custody rail paired with a flat exhibit record. New screens should reuse this relationship whenever they show repository history. Keep the timeline as the source of navigation and the exhibit as the source of detail; do not turn either into a generic KPI/card dashboard.

## Do's and Don'ts

### Do

- **Do** keep the paper / ink / ruled-line base and use the custom properties in the frontmatter as the source of truth.
- **Do** reserve signal red for action, selection, and evidence flags; use cobalt for focus and file access.
- **Do** keep the serif display voice, compact sans metadata, and monospace repository facts in their respective roles.
- **Do** preserve the numbered timeline, category markers, and flat exhibit relationship across breakpoints.
- **Do** make loading, empty, error, restore, and capture states explicit and honest about local repository data.
- **Do** retain `:focus-visible`, `aria-live`, `aria-pressed`, and `aria-busy` behavior when extending controls.

### Don't

- **Don't** add gradients, glassmorphism, ambient shadows, or rounded dashboard cards.
- **Don't** use saturated accents as large backgrounds or decorate the ledger with unearned activity.
- **Don't** replace the chain-of-custody rail with a generic table, chart, or card grid.
- **Don't** hide the timeline or evidence detail on mobile; stack the two planes instead.
- **Don't** introduce a new font, icon system, CSS-in-JS theme, or component framework without an explicit identity change.
- **Don't** imply cloud access or invent repository events; this surface only shows local API-backed evidence.
