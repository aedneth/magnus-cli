# Changelog

All notable changes to this project are documented here. The format is based on
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Initial project scaffold: TypeScript + ESM, `tsup` bundler, Vitest, ESLint/Prettier, CI.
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

[Unreleased]: https://github.com/eduardoborjas/magnus-cli/commits/main
