# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/aedneth/magnus-cli/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/aedneth/magnus-cli/releases/tag/v0.1.0
