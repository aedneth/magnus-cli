# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] — 2026-06-03

### Added

- `capture --watch` (Track C): real-time system-audio capture via
  [recmp3](https://github.com/aedneth/recmp3-cli). Records the PulseAudio
  `.monitor` source while you play a saved reel/TikTok, transcribes it (Groq
  Whisper, $0 Apify), and files one CKIS Type-B note with
  `transcript_source: recmp3-whisper` into `<vault>/00-inbox/`. Interactive
  ENTER-to-stop, or headless `--duration <sec>` with `--url`/`--author`. Source
  auto-detects, overridable via `--source` / `RECMP3_SOURCE` /
  `capture.recmp3Source`.
- Config: `capture.inboxSubdir` (default `00-inbox`) and `capture.recmp3Source`.
- Architecture decision records under `.brain/decisions/` (ADR-0001…0006).

### Changed

- **Package renamed to `@aedneth/magnus-cli`** (scoped) — both unscoped names
  (`magnus`, `magnus-cli`) are owned by other publishers on npm. Binary stays
  `magnus`. First public npm release.

### Fixed

- `package.json` `homepage` / `repository` / `bugs` URLs corrected from the
  wrong `eduardoborjas` GitHub username to `aedneth` (the v0.1.0 doc sweep
  missed package.json).

## [0.1.0] — 2026-06-02

### Added

- Initial project scaffold: TypeScript + ESM, `tsup` bundler, Vitest, ESLint/Prettier, CI matrix (ubuntu/macos/windows × node 20/22).
- Download core: ordered platform detection (`music.youtube.com` before `youtube.com`),
  audio/video flag builders, configurable output-folder map, `yt-dlp` subprocess wrapper.
- Commands: `download` (default), `audio`, `batch`, `capture`, `stats`, `config`,
  `doctor`, `manifest`, `mcp`.
- Agent-native layer: global `--json` (versioned envelope), `--yes`, deterministic POSIX
  exit codes, command/tool `manifest`, stdio MCP server.
- Capture pipeline: per-platform SQLite resume queues, 20-URL canary, spend ledger with
  $40 abort / $50 hard cap, Type-B CKIS frontmatter renderers, atomic vault deploy,
  never-store-expiring-MP4 rule.
- Dual licensing: AGPL-3.0 + commercial.

### Fixed

- CI workflow: moved `npm run build` before `npm test` so `dist/cli.js` exists when agent-mode integration tests run.
- CLI stdout flushing: replaced `process.exit()` with `process.exitCode` assignment to prevent pipe-buffer truncation on macOS + Node 20 for large JSON outputs (e.g. `magnus manifest --json`).

[Unreleased]: https://github.com/aedneth/magnus-cli/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/aedneth/magnus-cli/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/aedneth/magnus-cli/releases/tag/v0.1.0
