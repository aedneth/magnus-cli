---
type: decision
project: magnus-cli
status: adopted
date: 2026-06-03
reversal-cost: low
review-by:
tags: [decision, magnus-cli, ux, agent-native]
---

# ADR-0003 — Drop Ink TUI; stream child stdout + agent-native output

## Decision

magnus ships **no Ink/React TUI.** Progress is the downloader's own output:
`runDownload()` inherits yt-dlp's stdout/stderr so the native progress bar shows
through. Long capture runs log structured lines to stderr. Machine callers use
`--json`.

This **reverses** the OPUS_BOOTSTRAP's "Ink v5 + ora" resolution (decision #3),
which was written against a stale "not yet scaffolded" assumption.

## Rationale

- The v0.1.0 audit removed `ink`, `react`, `@types/react` — they had **zero
  imports**. Carrying a TUI runtime for a tool that mostly shells out to yt-dlp
  (which already renders progress) is dead weight, especially on the target
  Celeron N4120 laptop.
- Agent-native is the priority: `--json` envelope on stdout, logs on stderr,
  deterministic exit codes, `magnus manifest`, MCP server. A React reconciler
  fights that model.
- `capture --watch` is the one interactive command; it uses Node's built-in
  `readline/promises` (prompt on stderr, ENTER to stop), no framework needed.

## Consequences

- No rich multi-bar UI for batch downloads — acceptable; yt-dlp prints per-item.
- Smaller bundle, fewer transitive deps, faster cold start.
- If a TUI is ever wanted, it's additive and can sit behind a TTY check without
  touching the agent path.

See [[2026-06-03-watch-spec]].
