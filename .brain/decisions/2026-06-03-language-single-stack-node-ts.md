---
type: decision
project: magnus-cli
status: adopted
date: 2026-06-03
reversal-cost: high
review-by:
tags: [decision, magnus-cli, architecture]
---

# ADR-0001 — Single-stack Node.js + TypeScript (no Python for capture)

## Decision

All of magnus — CLI shell, download core, **and** the Apify capture pipeline —
is Node.js 20 (ESM) + TypeScript 5.5. The original overview left open whether
capture orchestration should stay in Python (proven in the CKIS Master Plan).
Resolved: **Node/TypeScript everywhere.**

## Rationale

- `runInstagram()`, `runTikTok()`, `runYouTube()` are already TypeScript god
  nodes in the shipped v0.1.0 scaffold — they exist and pass tests.
- Single stack = one toolchain (tsup/vitest/eslint), one dependency tree, one
  install (`npm i -g`), no Python venv to provision on the target laptop.
- `apify-client` has a first-class JS SDK; yt-dlp is shelled out the same way
  from any language.

## Consequences

- No Python interpreter dependency on the user's machine. `doctor` checks
  yt-dlp + ffmpeg only.
- webvtt parsing is done in-stack (`src/capture/vtt.ts`) rather than via the
  Python `webvtt-py` referenced in the Master Plan.

Supersedes the "leaning Python for capture scripts" note in `_overview.md`.
See [[2026-06-03-config-surface]].
