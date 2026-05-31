---
type: project-overview
project: magnus-cli
status: planning
created: 2026-05-11
modified: 2026-05-22
tags: [project, open-source, cli, media-downloader, yt-dlp, apify, typescript, nodejs]
related:
  - "[[03-knowledge/maps-of-content/Public-Repos-Master-Strategy]]"
  - "[[04-resources/tools/yt-dlp-universal-downloader]]"
  - "[[00-systems/workflows/ckis-social-captures-pipeline-master-plan]]"
  - "[[02-projects/recmp3-cli/_overview]]"
  - "[[02-projects/korvex/_overview]]"
---

# Magnus CLI — Universal Media Downloader + Social Capture

> Single installable CLI that replaces Eduardo's `.bashrc` `yt()` function and drives the CKIS Social Captures Pipeline. Two problem spaces merged: download anything (yt-dlp wrapper with TUI) and bulk-ingest 5,200 saved social posts (Apify integration).

━━━

## Status

`planning` — not yet scaffolded. Source material: existing `yt()` Bash function + CKIS Social Captures Pipeline Master Plan. No code written.

━━━

## What It Is

A cross-platform CLI tool (Node.js/TypeScript + Ink TUI) that:
1. Downloads media from any URL yt-dlp supports — replacing the current Bash-only `yt()` function.
2. Bulk-ingests saved posts from Instagram, TikTok, and YouTube via Apify actors + yt-dlp auto-subs, rendering them as CKIS Obsidian Markdown notes.

━━━

## Core Features

- **Auto-detection:** Platform resolved from URL. Critical order: `music.youtube.com` must match before `youtube.com` (existing gotcha from `yt()` function).
- **Smart output folders:** `~/Videos/Social Media/{YouTube,TikTok,Instagram,Twitter,Other}/`, `~/Music/YT Music/{General,Soundtracks}/` — matches current folder structure.
- **Audio mode:** yt-dlp `-x --audio-format mp3 --embed-metadata --embed-thumbnail` (YouTube Music, Soundcloud, Bandcamp).
- **Video mode:** yt-dlp `-f "bv*+ba/b"` for everything else.
- **Batch mode:** URL list file, progress bars via Ink.
- **Social capture mode:** Apify-powered bulk ingestion with 20-URL canary, spend cap enforcement ($40 abort / $50 hard cap), SQLite resume queue, atomic vault writes.
- **Transcript extraction:** Native from Apify for IG/TikTok; yt-dlp `--write-auto-subs --write-subs` + webvtt-py for YouTube; `transcript_source: unavailable` when absent.
- **Stats:** Download history by platform/date.
- **Doctor:** Verify yt-dlp, ffmpeg, Apify API key, bgutil PO-token provider.

━━━

## Commands

```bash
magnus <url>                    # Single URL (auto-detect platform + format)
magnus audio <url>              # Force audio/MP3 extraction
magnus batch <file>             # Batch from URL list file
magnus capture instagram        # Bulk ingest saved IG posts via Apify
magnus capture tiktok           # Bulk ingest saved TikTok posts via Apify
magnus capture youtube          # Bulk ingest saved YouTube playlists via yt-dlp
magnus stats                    # Download history + platform breakdown
magnus config                   # Set output dirs, Apify key, quality presets
magnus doctor                   # Dependency check (yt-dlp, ffmpeg, Apify, bgutil)
```

━━━

## Technical Architecture

| Layer | Choice | Reason |
|---|---|---|
| Runtime | Node.js 20 + TypeScript 5.5 | Consistent with recmp3-cli, flowclock-cli |
| TUI | Ink v5 | Progress bars, interactive prompts |
| CLI parsing | Commander v13 | Established pattern |
| Media download | yt-dlp subprocess | 1,800+ platforms; Eduardo already has it installed |
| Social capture | Apify SDK (`apify-client` Python or JS) | Native transcripts for IG/TikTok; see Master Plan |
| YouTube subs | yt-dlp `--write-auto-subs` + webvtt-py | $0 cost; verified flag set (A.4 in Master Plan) |
| Resume queue | SQLite (per-platform tables: `ig_queue`, `tt_queue`, `yt_queue`) | Survives mid-run abort |
| Config | XDG config paths (`~/.config/magnus/`) | Cross-platform |
| License | AGPL-3.0 + Dual Commercial | Open core model |

**Apify actors (capture mode):**
- Instagram reels: `apify/instagram-reel-scraper` — $2.30/1,000 on Starter plan. Native transcripts included.
- Instagram posts: `apify/instagram-post-scraper` — $2.30/1,000 on Starter.
- TikTok: `scrape-creators/best-tiktok-transcripts-scraper` — price unverified; 20-URL canary mandatory before bulk.
- YouTube: local yt-dlp only ($0); bgutil PO-token provider required (yt-dlp ≥ 2025.05.22).

**Output note format:** CKIS Type-B social-capture frontmatter — `type: resource`, `subtype: social-capture`, `transcript_source: native|auto-subs|unavailable`. Never downloads MP4s (CDN URLs expire in 3 days).

━━━

## Open Decisions

- [ ] **Language for capture scripts:** Node.js (single-stack) vs. keep Python for Apify orchestration (proven in Master Plan). Leaning Python for capture scripts, TypeScript for CLI shell.
- [ ] **Config surface:** env file at `~/.config/magnus/.env` mirroring `~/.config/ckis/.env`, or merged?
- [ ] **TUI framework:** Ink v5 or stay with simpler `ora` spinners + `cli-progress` for battery-constrained laptop (Celeron N4120)?
- [ ] **Package name:** `magnus` (global install via npm/pnpm) or `@korvex/magnus`?
- [ ] **First milestone scope:** Single URL download only (MVP), or include `magnus capture` from day one?
- [ ] **`magnus capture instagram --watch` spec:** Manual recmp3 pipeline (see [[00-systems/workflows/recmp3-social-capture-pipeline]]) is the working spec. Automate: detect monitor source, start record on play, stop at reel end, prompt URL + author, write note.

━━━

## Key Source Files

- `/home/eduardo.borjas/Documents/Second Brain/04-resources/tools/yt-dlp-universal-downloader.md` — `yt()` and `yts()` Bash implementations; exact yt-dlp flags; folder structure; critical platform-ordering gotcha.
- `/home/eduardo.borjas/Documents/Second Brain/00-systems/workflows/ckis-social-captures-pipeline-master-plan.md` — Full Apify architecture, cost ledger, actor schemas, three SKILL.md files, rollback plan, done criteria.

━━━

## Blockers

1. **Apify account + Starter plan ($29)** — required before `magnus capture` can be tested. Not needed for core download MVP.
2. **bgutil-ytdlp-pot-provider** running on `127.0.0.1:4416` — required for YouTube capture. Docker or Node script route.
3. **Firefox profile `ckis-yt`** with fresh cookies (≤30 min old at run time) — required for YouTube authenticated saves.
4. **Repo scaffolding** — not created yet; no `package.json`, no TypeScript config.
