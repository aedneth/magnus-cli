---
'magnus': minor
---

Initial v0.1.0 scaffold: agent-native universal media downloader (ordered platform
detection, audio/video flag sets, configurable output map) plus the Apify/yt-dlp
social-capture pipeline (per-platform SQLite resume queues, 20-URL canary, $40 abort /
$50 hard cap, Type-B CKIS frontmatter, atomic vault deploy, never-store-expiring-MP4).
Includes the full agent-native layer: global `--json`/`--yes`, deterministic POSIX exit
codes, `manifest`, and a stdio MCP server. Dual-licensed AGPL-3.0 + commercial.
