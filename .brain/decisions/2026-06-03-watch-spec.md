---
type: decision
project: magnus-cli
status: adopted
date: 2026-06-03
reversal-cost: medium
review-by:
tags: [decision, magnus-cli, capture, recmp3, ckis]
---

# ADR-0006 — `capture --watch` spec (recmp3 system-audio integration)

## Decision

`magnus capture <instagram|tiktok> --watch` records the PulseAudio **monitor**
source via recmp3, lets recmp3 transcribe (Groq Whisper), and files one CKIS
Type-B note with `transcript_source: recmp3-whisper` into `<vault>/00-inbox/`.
This automates the manual `recmp3-social-capture-pipeline` workflow.

## Mechanics

- **recmp3 is shelled out** (`RECMP3_BIN` override for tests) with
  `record --transcribe --json -y`. stdout is **captured** (its JSON envelope —
  transcript at `data.transcription.text`); stderr is **inherited** (live UI).
- **Stop signal:** recmp3 headless records until SIGINT. Interactively, magnus
  reads ENTER then sends `SIGINT` to the child. Headless/agent mode requires
  `--duration <sec>` (no TTY) — this keeps `--watch` testable and scriptable.
- **Source selection:** `--source` → `RECMP3_SOURCE` → `config.capture.recmp3Source`
  → auto-detect (`recmp3 sources --json`, pick the id ending in `.monitor`).
- **Metadata:** `--url` + `--author` (+ optional `--collection`); prompted on
  stderr when interactive, required as flags when headless.

## Rationale

- $0 Apify — only recmp3's Groq credits (~$0.001/min). Right tool when you're
  already watching the reel and curating as you go.
- Monitor source (not mic) captures what plays through the speakers.
- Prompts/readline write to **stderr** so `--json` stdout stays a clean
  envelope.

## Consequences

- Adds `recmp3-whisper` to the `TranscriptSource` union and `recmp3Source` /
  `inboxSubdir` to the capture config schema.
- `--watch` is the only interactive command; everything else is agent-clean.
- recmp3 must be installed and have a transcription provider configured; failure
  surfaces as `E_RECMP3_FAILED` (exit 4) with a `recmp3 doctor` hint.

See [[2026-06-03-no-ink-tui-streaming-stdout]] and [[2026-06-03-milestone-scope]].
