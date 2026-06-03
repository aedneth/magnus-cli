---
type: decision
project: magnus-cli
status: adopted
date: 2026-06-03
reversal-cost: medium
review-by:
tags: [decision, magnus-cli, roadmap, release]
---

# ADR-0005 — Milestone scope: what v1.0.0 actually is

## Decision

v1.0.0 = **Track A (download) shipped + Track B (capture) code-complete +
Track C (`capture --watch`) implemented + npm published.**

The OPUS_BOOTSTRAP planned Track A as a *future* v0.2.0 — but Track A was
already fully implemented and shipped in v0.1.0. This ADR re-bases the roadmap
on the real state rather than the stale "not yet scaffolded" assumption.

## Real state at decision time (commit ad14415)

- **Track A — done.** `detectPlatform()` (music.youtube.com ordered first),
  audio/video flag builders, smart output folders, `audio`, `batch`, `stats`,
  `doctor`. yt-dlp 2026.03.17 + ffmpeg present → `doctor` passes. 40 tests.
- **Track B — code-complete, `[BLOCKED-EXTERNAL]`.** Canary, $40/$50 cap,
  per-platform SQLite resume queues, atomic vault writes, renderNote — all
  implemented. Cannot E2E-verify without an Apify account/token (deferred).
- **Track C — built in this session.** `capture --watch` via recmp3.
- **Agent-native — done.** `--json`, `manifest`, MCP, exit codes.

## Consequences

- Going straight from v0.1.0 → **v1.0.0** (skipping the planned 0.2/0.3/0.4
  intermediates) because their scope already landed.
- Track B stays behind an external dependency; its code is shipped and unit-
  tested with mocks, flagged in `doctor` (`apify-token: not set`).

See [[2026-06-03-package-name-scoped]] and [[2026-06-03-watch-spec]].
