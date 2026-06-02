<div align="center">

# magnus

**Universal `yt-dlp` media downloader + Apify-driven social-capture pipeline — built for humans *and* terminal AI agents.**

[![CI](https://github.com/eduardoborjas/magnus-cli/actions/workflows/ci.yml/badge.svg)](https://github.com/eduardoborjas/magnus-cli/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0%20%2B%20Commercial-blue.svg)](#license)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](https://nodejs.org)

</div>

Magnus does two things:

1. **Download anything `yt-dlp` supports** — auto-detects the platform from a URL and
   routes the file to the right folder with the right flags. It replaces the classic
   `.bashrc` `yt()`/`yts()` shell functions.
2. **Bulk-ingest your saved social posts** — Instagram, TikTok and YouTube — into clean,
   transcribed Obsidian/CKIS Markdown notes via Apify (native transcripts) and local
   `yt-dlp` auto-subtitles, with spend caps and resumable queues.

---

## Agent-native by design

Like `gh` and `vercel`, **every** command works the same for a person at a terminal and
for an AI agent (Claude Code, Codex, Gemini CLI, Hermes, OpenClaw, OpenCode, DeepSeek) on
Linux, macOS and Windows:

- **`--json`** on every command → stable, versioned, machine-readable output on `stdout`
  (human logs go to `stderr`, so pipes stay clean).
- **`--yes`** skips every prompt; **non-interactive by default** when there's no TTY.
- **Deterministic POSIX exit codes** for scripting (`0` ok, `6` budget abort, …).
- **`magnus manifest --json`** enumerates every command, flag and exit code.
- **`magnus mcp`** runs an MCP server so agents can discover and call commands directly.
- **stdin/stdout composable** — `cat urls.txt | magnus batch - --json | jq …`.

See [`AGENTS.md`](./AGENTS.md) for the agent integration guide.

---

## Install

```bash
npm install -g magnus
# or: pnpm add -g magnus
```

Magnus shells out to **`yt-dlp`** and **`ffmpeg`** — install those too, then verify:

```bash
magnus doctor
```

## Quickstart

```bash
magnus "https://music.youtube.com/watch?v=…"     # → ~/Music/YT Music/General
magnus "https://www.youtube.com/watch?v=…"       # → ~/Videos/Social Media/YouTube
magnus audio "https://…" --soundtrack            # → ~/Music/YT Music/Soundtracks
magnus batch urls.txt                            # one URL per line (use - for stdin)

magnus capture instagram --input ./ig_saved/     # bulk-ingest saved posts (canary-gated)
magnus stats                                     # download history by platform
magnus config list                               # show resolved config
```

> **Tip:** always quote URLs containing `&`, or your shell will background the command.

## Configuration

Config lives under XDG paths (`~/.config/magnus/` on Linux):

- `config.json` — output folders, budget caps, vault path, defaults.
- `.env` (chmod `600`) — secrets such as `APIFY_TOKEN`.
- `magnus.db` (data dir) — resume queues, spend ledger, download history.

```bash
magnus config path            # print the resolved config directory
magnus config set capture.budgetHardCapUsd 50
```

## License

Magnus is **dual-licensed**:

- **GNU AGPL-3.0-or-later** — free and open for the public. See [`LICENSE`](./LICENSE).
  If you run a modified version as a network service, you must publish your source.
- **Commercial license** — for companies that want to integrate or resell Magnus in a
  proprietary product/service without the AGPL's source-disclosure terms.
  See [`LICENSE-COMMERCIAL.md`](./LICENSE-COMMERCIAL.md).

Permissive MIT/Apache licensing is **intentionally not offered**: it would let a company
use and resell this work with no agreement. Commercial inquiries: **eduardoa.borjas@gmail.com**.

---

<sub>Part of the **Korvex** agent-native developer-tool suite.</sub>
