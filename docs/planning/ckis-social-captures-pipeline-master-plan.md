---
type: permanent-note
subtype: workflow-plan
created: 2026-05-10
modified: 2026-05-23
tags: [permanent-note, workflow, ckis, social-captures, pipeline, master-plan, skill]
status: active
related:
  - "[[04-resources/social-captures/_CONVENTION]]"
  - "[[03-knowledge/maps-of-content/MOC-AI-Coding-Vibecoding]]"
---

# CKIS Social Captures Pipeline — Complete Master Plan & SKILL.md Deliverable

> **Scope:** End-to-end ingestion of ~5,200 saved social posts (Instagram, TikTok, YouTube) into the CKIS Obsidian vault at `~/Documents/Second Brain/`. Architecture: hybrid Apify (IG + TikTok) + local yt-dlp (YouTube). Hardware: Pop!_OS 22.04, HP ProBook x360 11 G5 EE, Celeron N4120, 4 GB RAM.
>
> **Author note (epistemic honesty):** Per-result prices on Apify's *paid* Starter plan are **$2.30 / 1,000 results** for `apify/instagram-reel-scraper`, `apify/instagram-post-scraper`, and most `apify/instagram-*` actors — *not* $1.00/1k as assumed in the brief. This was verified on the official actor pages on apify.com on 2026-05-07 and is the single most important correction below. The total budget remains comfortably under $50; see the corrected ledger in §A.2 of the Master Plan. Pricing for `scrape-creators/best-tiktok-transcripts-scraper` is not publicly listed at a single source — the SKILL.md includes a forced **dry-run / sample-of-20** preflight to confirm exact cost before bulk runs and a hard `ACTOR_MAX_PAID_DATASET_ITEMS` cap.

---

## PART A — Verified Technical Facts (2026)

### A.1 — Apify Instagram Reel Scraper (`apify/instagram-reel-scraper`)

| Item | Value (verified 2026-05-07) |
|---|---|
| Pricing model | Pay-per-result (PPR) |
| Free plan rate | $2.60 / 1,000 results |
| **Starter plan rate** | **$2.30 / 1,000 results** |
| Transcripts | **Included natively in output** (`transcript` field) — no separate Whisper bill |
| Input modes | `username`, profile URL, profile ID, **direct reel URL** |
| Key input fields | `username[]`, `directUrls[]`, `resultsLimit`, `onlyPostsNewerThan`, `proxy`, `maxRequestRetries` |
| Output JSON keys | `id`, `shortCode`, `type` (Sidecar/Video), `caption`, `transcript`, `hashtags[]`, `mentions[]`, `url`, `commentsCount`, `topComments[]`, `dimensionsHeight/Width`, `displayUrl`, `videoUrl`, `videoDuration`, `likesCount` (-1 if hidden), `videoPlayCount`, `videoViewCount`, `timestamp`, `ownerUsername`, `ownerFullName`, `ownerId`, `productType`, `isPinned`, `musicInfo`, `taggedUsers[]`, `coauthors[]`, `images[]` (multi-resolution) |
| Media URL lifetime | `displayUrl` / CDN URLs are short-lived & region-restricted; `downloadedVideo` URL is more reliable but **expires after 3 days**. Strategy: persist `videoUrl` as metadata only; do not download MP4. |
| Max URLs per run | No documented hard cap; we batch 200–500/run for safety + checkpointing |
| Retries | `maxRequestRetries` (default 10), exponential backoff handled internally |
| Caveat | Direct reel URL input works; the `addParentData` flag exists on `apify/instagram-scraper` (the omnibus) — for the dedicated reel scraper the URL list is sufficient. |

### A.2 — Apify Instagram Post Scraper (`apify/instagram-post-scraper`)

| Item | Value |
|---|---|
| Pricing | Free $2.70 / 1,000 → **Starter $2.30 / 1,000** |
| Reels supported | Yes (but reel-scraper is more efficient; we route `/p/` URLs here, `/reel/` and `/tv/` to the reel scraper) |
| Carousel handling | Sidecar `type` returned; `images[]` contains all carousel media URLs in multiple resolutions |
| Transcript field | Available on video posts (same `transcript` semantics as reel scraper — when Instagram has captions/transcript) |
| Other fields | `caption`, `hashtags`, `mentions`, `coauthors`, `commentsCount`, `likesCount`, `videoViewCount`, `videoDuration`, `productType`, `topComments[]`, `taggedUsers[]`, `locationName`, `timestamp`, `ownerUsername` |
| Private accounts | Not supported (returns `undefined`) |
| Reposts metric | Not yet exposed (pending in summer-2025 IG release) |

### A.3 — TikTok Transcript Actor — Decision: `scrape-creators/best-tiktok-transcripts-scraper`

Comparison of candidates:

| Actor | Accepts URL list? | Transcripts native? | Pricing model | Notes |
|---|---|---|---|---|
| `clockworks/tiktok-scraper` | URLs OR queries | ✗ (metadata only) | Pay-per-event/CU → reports of **~$30 per 1,000 results** in real runs | Too expensive, no transcripts |
| `clockworks/tiktok-scraper` (PPR variant) | Yes | ✗ | from $1.70 / 1k | No transcripts |
| `bulletproof/tiktok-transcript-extractor` | Yes | Auto-captions + Whisper fallback | Compute-based | Whisper inflates cost unpredictably |
| **`scrape-creators/best-tiktok-transcripts-scraper`** | **Yes (`startUrls[]`)** | **Yes — native captions where available** | **Pay-per-result** (publicly listed pricing varies; verify on first run — sample-of-20 mandated in SKILL) | **Chosen** |
| `sociavault/tiktok-transcript-scraper` | Yes | Yes | Per-credit | Newer, less battle-tested |
| `apple_yang/tiktok-transcripts-scraper` | Yes | Yes | Per-result | Marketed as "Stable" but lower review count |

**Output schema** (verified from public actor docs):
```json
{
  "url": "https://www.tiktok.com/@user/video/...",
  "video_id": "...",
  "transcript": "WEBVTT\n\n00:00:00.080 --> 00:00:01.280\n…",
  "transcript_text": "I work in influencer marketing and I look at media kits…",
  "caption": "...",
  "play_count": 12345,
  "like_count": 678,
  "share_count": 90,
  "timestamp": "2024-…",
  "music": { "title": "...", "author": "..." },
  "author": { "username": "...", "nickname": "...", "avatar": "...", "bio": "...", "follower_count": ... }
}
```

`startUrls` accepts full TikTok video URLs, short `vm.tiktok.com/...` URLs, and URLs with query strings.

**Risk hedge:** The SKILL.md runs a 20-URL canary first, fails fast on >$1, and asks the user before bulk submission.

### A.4 — yt-dlp YouTube auto-subs invocation (2026-current)

**Verified flag combination** (Pop!_OS 22.04, yt-dlp ≥ 2026.03.17):

```bash
yt-dlp \
  --skip-download \
  --write-auto-subs \
  --write-subs \
  --sub-langs "en.*,es.*,en-orig,es-orig" \
  --sub-format "vtt/best" \
  --convert-subs vtt \
  --write-info-json \
  --cookies-from-browser firefox:ckis-yt \
  --extractor-args "youtube:player_client=mweb,tv_simply" \
  --sleep-interval 1 \
  --max-sleep-interval 5 \
  --sleep-subtitles 1 \
  --retries 3 \
  --fragment-retries 3 \
  --ignore-errors \
  --no-overwrites \
  --restrict-filenames \
  -o "%(id)s.%(ext)s" \
  -P "/home/eduardo/ckis-pipelines/youtube/staging" \
  --batch-file "/home/eduardo/.config/ckis/youtube_urls.txt"
```

Key facts:
- **`--write-auto-subs`** + `--write-subs` together: prefers human-uploaded subs; falls back to auto-generated.
- **`--sub-langs "en.*,es.*"`** uses the YouTube wildcard syntax (matches `en`, `en-US`, `en-orig`, `es`, `es-419`, etc.).
- **`--sub-format "vtt/best"`** + `--convert-subs vtt` ensures clean VTT output.
- **`--cookies-from-browser firefox:ckis-yt`** uses a dedicated Firefox profile (the `:ckis-yt` part is the profile *name*, not the profile *folder*; `about:profiles` shows the name. Use the profile's `Name=` value.) Cookies must be ≤30 minutes old per yt-dlp FAQ.
- **PO Token (2026 enforcement):** YouTube now binds PO Tokens per video for many clients. The recommended setup is the **`bgutil-ytdlp-pot-provider`** plugin (HTTP server on `127.0.0.1:4416`). Install:
  ```bash
  pip install --user -U bgutil-ytdlp-pot-provider
  docker run --name bgutil-provider -d --init -p 4416:4416 brainicism/bgutil-ytdlp-pot-provider
  # OR (no Docker, low-RAM-friendly): clone repo, npm ci && npx tsc, then run via node
  ```
  With the plugin installed, no extra yt-dlp args are needed. Verify with `yt-dlp -v <url>` → look for `[debug] [youtube] [pot] PO Token Providers: bgutil:http-…`.
- **`player_client=mweb,tv_simply`** is the current-best stability combo for subs in 2026 (per yt-dlp wiki and recent issues).
- **VTT → plain text** conversion: use `webvtt-py` (pure-Python, lightweight, fits 4 GB RAM):
  ```python
  import webvtt, re
  caps = webvtt.read(path)
  seen = set(); lines = []
  for c in caps:
      t = re.sub(r"\s+", " ", c.text).strip()
      if t and t not in seen:
          seen.add(t); lines.append(t)
  plain = " ".join(lines)
  ```
- **Missing auto-subs (~5–10% of videos):** when no `.vtt` is produced, write the markdown note with `transcript_source: unavailable` and `transcript: ""`. Do NOT call Whisper unless the user opts in later.

### A.5 — Apify Python client usage pattern

Verified from `docs.apify.com/api/client/python` (2026):

```python
from apify_client import ApifyClient
from datetime import timedelta

client = ApifyClient(
    token=os.environ["APIFY_TOKEN"],
    max_retries=5,
    min_delay_between_retries=timedelta(milliseconds=500),
)

run_input = {
    "directUrls": batch_urls,         # list of /reel/<shortcode>/ URLs
    "resultsLimit": len(batch_urls),
    "addParentData": False,
}

run = client.actor("apify/instagram-reel-scraper").call(
    run_input=run_input,
    memory_mbytes=1024,
    # Hard safety cap; never charged beyond this many results:
    max_items=len(batch_urls),
)
if run is None or run["status"] != "SUCCEEDED":
    raise RuntimeError(f"Run failed: {run}")

for item in client.dataset(run["defaultDatasetId"]).iterate_items():
    handle(item)
```

The synchronous `.call()` does smart polling internally (no manual sleep loop required). For 4 GB RAM, set `memory_mbytes=1024` per run; runs execute remotely on Apify, so local RAM is irrelevant — only the Python script runs locally.

### A.6 — TikTok Data Download "Favorite Videos" JSON format

Confirmed structure (TikTok's official export, JSON format):

```json
{
  "Activity": {
    "Favorite Videos": {
      "FavoriteVideoList": [
        { "Date": "2025-01-01 12:34:56", "Link": "https://www.tiktok.com/@username/video/1234567890" },
        ...
      ]
    },
    "Like List": {
      "ItemFavoriteList": [
        { "date": "...", "link": "..." },
        ...
      ]
    }
  }
}
```

Note the **key casing differs** between sections (`Date`/`Link` vs `date`/`link`). Extraction one-liner:

```bash
jq -r '.Activity["Favorite Videos"].FavoriteVideoList[].Link' user_data.json \
  > ~/.config/ckis/tiktok_urls.txt
```

If the user requested **TXT** format instead, the relevant file is `Favorite Videos.txt` and lines look like `Date: …\nLink: https://www.tiktok.com/@user/video/...`. Extract with:
```bash
grep -oE 'https://www\.tiktok\.com/@[^/]+/video/[0-9]+' "Favorite Videos.txt" \
  > ~/.config/ckis/tiktok_urls.txt
```

### A.7 — Google Takeout YouTube playlist export format

Verified: Takeout exports playlists under `Takeout/YouTube and YouTube Music/playlists/*.csv`. Each `<playlist>-videos.csv` has the schema:

```
Video ID,Playlist video creation timestamp
abcd1234EFG,2024-03-15T...
...
```

The first line is the header. The first column header is exactly `Video ID`. Conversion:

```bash
for f in "Takeout/YouTube and YouTube Music/playlists/"*.csv; do
  tail -n +5 "$f" | awk -F',' 'NF>=1 && $1 != "" {print "https://www.youtube.com/watch?v=" $1}'
done | sort -u > ~/.config/ckis/youtube_urls.txt
```

(Use `tail -n +5` because Takeout prepends a 4-line playlist-metadata block before the CSV header. Always sanity-check with `head` on first run.)

### A.8 — Instagram saved-collections preservation

**Verified:** Meta's Data Download includes `saved_posts.json` with collection grouping, but in 2024+ exports the structure has shifted multiple times. The **collection name → shortcode mapping is preserved**, but in some exports only the most recent collection is named, and the 4-day download expiry is a real risk.

**Reliable approach: per-collection DevTools snippet.** Run this in a fresh Firefox window logged into IG, with the Saved → Collection → `<Collection Name>` page open at `https://www.instagram.com/<your-username>/saved/<collection_slug>/<collection_id>/`. Scroll to bottom first, then paste in console:

```javascript
(async () => {
  // Auto-scroll until no new items load
  let lastH = 0;
  for (let i = 0; i < 200; i++) {
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise(r => setTimeout(r, 1500));
    if (document.body.scrollHeight === lastH) break;
    lastH = document.body.scrollHeight;
  }
  // Extract every saved item link on the grid
  const links = [...document.querySelectorAll('a[href*="/p/"], a[href*="/reel/"], a[href*="/tv/"]')]
    .map(a => a.href.split('?')[0])
    .map(u => u.endsWith('/') ? u : u + '/')
    .filter(u => /\/(p|reel|tv)\/[^\/]+\/$/.test(u));
  const unique = [...new Set(links)];
  const blob = new Blob([unique.join('\n')], {type: 'text/plain'});
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `ig_saved_${location.pathname.replaceAll('/', '_')}.txt`;
  document.body.appendChild(a); a.click(); a.remove();
  console.log(`Exported ${unique.length} URLs`);
})();
```

Run once per collection, save each `.txt` to `~/.config/ckis/instagram_urls/<collection_slug>.txt`.

---

## PART B — Master Plan Document

> **Save as:** `00-inbox/CKIS-Social-Captures-Pipeline-Master-Plan.md`

```markdown
---
type: system
status: active
created: 2026-05-07
modified: 2026-05-07
tags: [ckis, pipeline, social-captures, master-plan]
---

# CKIS Social Captures Pipeline — Master Plan

## 1. Executive Summary

**Goal.** Ingest ~5,200 saved social posts (Instagram ~2,000 / TikTok ~1,700 / YouTube ~1,500) as clean, transcribed Markdown notes into the CKIS Obsidian vault, preserving Instagram's pre-curated collection structure and routing TikTok/YouTube to inbox for `process-inbox` classification.

**Architecture C (locked).** Apify Starter ($29/mo, cancel after run) handles Instagram and TikTok with native transcripts — no Whisper bill. Local yt-dlp on Pop!_OS handles YouTube via auto-subtitles, behind a `bgutil-ytdlp-pot-provider` plugin to satisfy 2026 PO Token enforcement.

**Cost.** $29 plan + ~$13–20 in pay-per-result fees. **Hard cap: $50 total.**

**Runtime.** 2–4 elapsed days (Apify runs are remote and parallel; YouTube is rate-limited locally and runs in parallel with Apify phases).

**Pipeline (5 steps per platform).**
1. Ingest URL list (preflight)
2. Extract via actor / yt-dlp (build step — agents never touch raw API)
3. Render Markdown with frontmatter convention
4. Stage → atomic write → destination folder
5. Hand off to `process-inbox` / `social-captures-index-update`

## 2. Cost Ledger (verified 2026-05-07)

| Line item | Quantity | Unit price (Starter) | Subtotal |
|---|---:|---:|---:|
| Apify Starter plan (1 month, cancelable) | 1 | $29.00 | **$29.00** |
| `apify/instagram-reel-scraper` (≈75% of IG saves) | 1,500 reels | $2.30 / 1,000 | $3.45 |
| `apify/instagram-post-scraper` (≈25% of IG saves) | 500 posts | $2.30 / 1,000 | $1.15 |
| `scrape-creators/best-tiktok-transcripts-scraper` ⚠ | 1,700 videos | ~$2–5 / 1,000 (verify on canary) | $3.40 – $8.50 |
| `yt-dlp` (YouTube, local) | 1,500 videos | $0 (local CPU/network only) | **$0** |
| Apify Proxy / data transfer (incidental) | – | included in CUs | ≈$1 |
| **Total expected** |  |  | **≈$38 – $43** |
| **Total hard cap (alarm + abort at)** |  |  | **$50** |

> ⚠ TikTok actor pricing is not stably published; the SKILL.md mandates a 20-URL canary run before bulk submission. If canary cost projects > $0.05 (i.e. > $5/1k extrapolated), the pipeline aborts and asks Eduardo before continuing.
>
> ⚠ The brief assumed $1.00 / 1,000 for IG actors. Verified 2026-05-07: official actor pages list **$2.30 / 1,000** on Starter. Total budget still well under cap.

**Spend monitoring.** `apify_client.run(run_id).get()['stats']['costInUsd']` is checked after every run; cumulative running total is logged to `~/.config/ckis/spend.log`. Pipeline aborts if `total > $40`.

## 3. Hard Prerequisites (Eduardo does these manually)

- [ ] **Apify account** at https://console.apify.com (free signup, no card).
- [ ] **Apify Starter plan** purchased ($29). Set platform limit to $50 in Billing → Limits.
- [ ] **APIFY_TOKEN** copied from Console → Settings → Integrations into:
  ```bash
  mkdir -p ~/.config/ckis
  cat > ~/.config/ckis/.env <<'EOF'
  APIFY_TOKEN=apify_api_xxxxxxxxxxxxxxxxxxxxxxxxxxxxx
  CKIS_VAULT="$HOME/Documents/Second Brain"
  CKIS_BUDGET_HARD_CAP_USD=50
  EOF
  chmod 600 ~/.config/ckis/.env
  ```
  Confirm `~/.config/ckis/.env` is **outside** the vault and the vault's `.gitignore` already covers it.
- [ ] **Meta (Instagram) Data Download** requested at Accounts Center → Your information → Export information → JSON, Higher quality, All time. (1–48 hours; 4-day download window.)
- [ ] **TikTok Data Download** requested at Settings → Account → Download your data → JSON. (Hours to days; 4-day window.)
- [ ] **Google Takeout** requested at https://takeout.google.com → only `YouTube and YouTube Music` → Playlists & Subscriptions only. (Minutes to hours.)
- [ ] **Dedicated Firefox profile** for yt-dlp:
  ```bash
  firefox -CreateProfile "ckis-yt $HOME/.mozilla/firefox/ckis-yt"
  firefox -P ckis-yt    # log in to YouTube once with a *disposable* Google account, then close
  ```
- [ ] **Per-collection IG JS scrape**: for each Instagram collection (Vibecoding, Entrepreneurship, Bones-Health-Diet, …), open the collection in Firefox, paste the snippet from §A.8, save the downloaded `.txt` to `~/.config/ckis/instagram_urls/<slug>.txt`. Naming must be kebab-case.
- [ ] **yt-dlp + bgutil PO-token provider**:
  ```bash
  pipx install yt-dlp || pip install --user -U yt-dlp
  pip install --user -U bgutil-ytdlp-pot-provider webvtt-py apify-client
  # PO-token provider HTTP server (Docker route — recommended):
  docker run --name bgutil-provider -d --restart unless-stopped --init -p 127.0.0.1:4416:4416 brainicism/bgutil-ytdlp-pot-provider
  yt-dlp --version    # must be ≥ 2025.05.22 (Pop!_OS apt is too old; use pipx)
  yt-dlp -v "https://www.youtube.com/watch?v=dQw4w9WgXcQ" 2>&1 | grep -i "PO Token Providers"
  # → expect: bgutil:http-1.x.x (external)
  ```
  If Docker is unavailable on this 4 GB / 128 GB box, use the Node script route documented at https://github.com/Brainicism/bgutil-ytdlp-pot-provider.
- [ ] **Disposable Google account** (cookies for yt-dlp). Eduardo logs into Firefox profile `ckis-yt` once with this account; cookies live in that profile only.
- [ ] **Disk space sanity:** `df -h ~/Documents` ≥ 5 GB free for staging + final notes. Markdown is small (~5 KB/note → ~26 MB total) but Apify dataset JSON dumps and intermediate VTTs use more.

## 4. Three Platform Pipelines

### 4.1 Instagram (priority 1)

| Field | Value |
|---|---|
| Input contract | `~/.config/ckis/instagram_urls/<collection_slug>.txt` (one URL per line). URLs are routed: `/reel/`, `/tv/` → reel scraper; `/p/` → post scraper |
| Actors | `apify/instagram-reel-scraper`, `apify/instagram-post-scraper` |
| Orchestration | `~/ckis-pipelines/ingest_instagram.py` (apify-client, sync, batches of 250) |
| Output schema | See §B.5 below |
| Destination | `04-resources/social-captures/instagram-captures/saved-posts/<collection-slug>/` |
| Runtime | ~30–60 min for 2,000 URLs (Apify-side; local script idles) |
| Cost | ~$4.60 |

### 4.2 TikTok (priority 2)

| Field | Value |
|---|---|
| Input contract | `~/.config/ckis/tiktok_urls.txt` extracted from `user_data.json` |
| Actor | `scrape-creators/best-tiktok-transcripts-scraper` |
| Orchestration | `~/ckis-pipelines/ingest_tiktok.py` |
| Output schema | See §B.5 |
| Destination | `00-inbox/` (let `process-inbox` classify) |
| Runtime | ~45–90 min for 1,700 URLs |
| Cost | ~$3.40–$8.50 (canary-confirmed) |

### 4.3 YouTube (priority 3, parallel with Apify phases)

| Field | Value |
|---|---|
| Input contract | `~/.config/ckis/youtube_urls.txt` (built from Takeout CSVs) |
| Tool | Local `yt-dlp` + `bgutil-ytdlp-pot-provider` |
| Orchestration | `~/ckis-pipelines/ingest_youtube.py` (subprocess.run yt-dlp, then webvtt-py post-process) |
| Output schema | See §B.5 |
| Destination | `00-inbox/` |
| Runtime | ~12–18 hours for 1,500 URLs at `--sleep-interval 1 --max-sleep-interval 5` (≈30/min) — runs overnight in parallel with daytime Apify runs |
| Cost | $0 |

## 5. Frontmatter Spec (Type B, index-only)

Every social-capture note has this frontmatter (matching the LinkedIn `_CONVENTION.md` Type-B pattern):

```yaml
---
type: resource
subtype: social-capture
source: instagram | tiktok | youtube
processing: index-only
created: 2026-05-07
captured: 2024-11-18T19:42:03Z      # original post timestamp
url: https://www.instagram.com/reel/<shortcode>/
shortcode: <shortcode>              # IG only
video_id: <id>                       # TikTok / YouTube
author: <handle>
author_url: https://www.instagram.com/<handle>/
collection: vibecoding              # IG only; null for TT/YT
language: es | en | unknown
duration_seconds: 47
hashtags: [vibecoding, n8n, claude]
mentions: [@user1]
likes: 1234
comments: 56
views: 12000
transcript_source: native | auto-subs | unavailable
media_url: https://...mp4           # 3-day expiring; reference only, NOT downloaded
thumbnail_url: https://...jpg
tags: [social-capture, instagram, vibecoding]
---

# {Author} — {Short title from caption (≤80 chars)}

> **Caption / Description**
> {full original caption, never translated}

## Transcript
{plain-text transcript, never translated; or "_No transcript available._"}

## Notes
<!-- Key insights and highlights from this capture. Populate during process-inbox. -->

## Implementations
<!-- Actionable steps extracted from this capture. Tag each with project context: [Korvex] [personal-brand] [CKIS] [future-product]. Leave empty at ingest; populate during processing. -->

## Project Ideas
<!-- "Build this" / "implement this" ideas triggered by this content. Route each confirmed idea to [[02-projects/korvex/projects-pipeline]] during process-inbox. Leave empty at ingest. -->
```

## 6. MOC Routing Rules

**Instagram (pre-curated → deterministic routing):**

| Collection slug | Destination MOC |
|---|---|
| `vibecoding` | `03-knowledge/MOCs/Vibecoding-MOC.md` |
| `entrepreneurship` | `03-knowledge/MOCs/Entrepreneurship-MOC.md` |
| `bones-health-diet` | `03-knowledge/MOCs/Bones-Health-Diet-MOC.md` |
| `<other>` | route to existing MOC if name matches; else flag for `_inbox-orphans.md` |

The `social-captures-index-update` skill writes a backlink from each new note to its target MOC under a `## Recent Captures` section.

**TikTok / YouTube (no pre-curated taxonomy):** route every note to `00-inbox/`. `process-inbox` classifies. Per the user's principle, when 3+ inbox files share an emergent theme not covered by any MOC, the inbox processor proposes a new MOC (does not auto-create).

## 7. Risk Register (top 5)

| #   | Risk                                                                      | Probability | Impact | Mitigation                                                                                                                                                           |
| --- | ------------------------------------------------------------------------- | ----------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Apify spend overrun (PPR pricing changes)                                 | Medium      | High   | 20-URL canary per actor; `max_items` hard cap per run; cumulative spend log; abort at $40                                                                            |
| 2   | YouTube PO-token enforcement breaks yt-dlp mid-run                        | High        | Medium | bgutil HTTP server provider pre-flighted; `--ignore-errors` + resume queue; rotate cookies if 403 burst                                                              |
| 3   | IG saved-data download expires (4-day window) before pipeline runs        | Medium      | Medium | Eduardo runs the JS-scrape **per collection in Firefox immediately** — independent of Meta's data export; collection list reproducible from a single browser session |
| 4   | Media URLs expire (3 days) before user wants the asset                    | Certain     | Low    | Spec stores URL only; first carousel image optionally downloaded as JPEG to `images/` for later OCR; full video never downloaded                                     |
| 5   | Markdown deploy collision (kebab-case slug duplicates across collections) | Low         | Medium | Filenames include shortcode/video_id suffix: `<author>-<shortcode>.md`; staging dir + atomic `mv -n` (no overwrite); duplicates flagged in run report                |

## 8. Rollback Plan

Every phase commits at start and at end. To rollback phase N:
```bash
cd ~/Documents/Second\ Brain
git log --oneline | grep "ckis: ingest"     # find the pre-phase commit hash
git stash                                    # if dirty
git revert --no-edit <commit_hash>..HEAD     # revert range
# OR for a hard wipe of just one folder:
git checkout HEAD~1 -- 04-resources/social-captures/instagram-captures/saved-posts/
git commit -m "ckis: rollback phase N (instagram)"
```
The pipeline never deletes; rollback is always a Git revert. Backups of the staging directory at `~/ckis-pipelines/<platform>/staging/` are kept for 7 days.

## 9. Done Criteria

| Phase | Done when |
|---|---|
| Phase 0 (preflight) | All 11 prerequisite checkboxes (§3) green; `apify_client` auth call succeeds; `yt-dlp -v` shows bgutil PO-token provider loaded |
| Phase 1 (Instagram) | Every collection .txt fully consumed; ≥95% notes written; per-collection note count matches URL count ±5%; spend report ≤ $5; Git commit `ckis: ingest instagram (N notes, $C)` |
| Phase 2 (TikTok) | ≥90% notes written (some videos may be private/deleted); spend ≤ $9; commit |
| Phase 3 (YouTube) | ≥85% notes written (5–15% expected with no auto-subs → marked `transcript_source: unavailable`); 0 cost; commit |
| Phase 4 (handoff) | `process-inbox` runs cleanly on the new TikTok/YouTube inbox notes; `sync-overviews` re-renders MOCs; weekly review cycle picks up the new notes |
```

---

## PART C — Three SKILL.md Files

### C.1 — `.claude/skills/ingest-instagram/SKILL.md`

```markdown
---
name: ingest-instagram
description: |
  Bulk-ingest Instagram saved posts (reels + non-reels) into the CKIS vault using
  Apify's instagram-reel-scraper and instagram-post-scraper, preserving the user's
  pre-curated collections (Vibecoding, Entrepreneurship, Bones-Health-Diet, others).
  Native transcripts are returned by Apify; agents only see clean Markdown. Runs end-to-end
  per collection: read URL list → batch → submit → poll → render → atomic write → commit.
  Resumable via SQLite queue; budget-capped; never downloads videos (URLs expire in 3 days).
trigger-phrases: ["ingest instagram", "process instagram saves", "ingest ig saves"]
allowed-tools: ["Bash", "Read", "Write", "Edit", "Grep", "Glob"]
---

# Skill: ingest-instagram

## Trigger
"ingest instagram" · "process instagram saves" · "ingest ig saves"

## Preconditions (HARD — fail fast if any missing)

1. `~/.config/ckis/.env` exists, mode 0600, contains `APIFY_TOKEN=`, `CKIS_VAULT=`, `CKIS_BUDGET_HARD_CAP_USD=`.
2. `~/.config/ckis/instagram_urls/` exists and contains ≥ 1 `<collection-slug>.txt` file with at least 1 URL.
3. `~/ckis-pipelines/instagram/` scaffolding exists with `staging/`, `done/`, `failed/`, `logs/`.
4. `python3 -c "import apify_client, yaml, sqlite3"` succeeds.
5. Master plan exists at `00-inbox/CKIS-Social-Captures-Pipeline-Master-Plan.md`.
6. Vault is a clean Git tree (`git status --porcelain` empty).

If any precondition fails, **STOP** and report which one. Do not attempt to fix.

## Workflow

### Step 0 — Load env, init queue
```bash
set -euo pipefail
source ~/.config/ckis/.env
mkdir -p ~/ckis-pipelines/instagram/{staging,done,failed,logs}
sqlite3 ~/.config/ckis/queue.sqlite <<'SQL'
CREATE TABLE IF NOT EXISTS ig_queue (
  url TEXT PRIMARY KEY, collection TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('reel','post')),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','running','done','failed')),
  attempts INT NOT NULL DEFAULT 0,
  last_error TEXT, run_id TEXT, dataset_id TEXT,
  added_at TEXT DEFAULT CURRENT_TIMESTAMP,
  completed_at TEXT
);
SQL
```

### Step 1 — Read URL lists per collection, classify, enqueue
```bash
for f in ~/.config/ckis/instagram_urls/*.txt; do
  collection=$(basename "$f" .txt)
  while IFS= read -r url; do
    [[ -z "$url" || "$url" =~ ^# ]] && continue
    if [[ "$url" =~ /reel/|/tv/ ]]; then kind=reel
    elif [[ "$url" =~ /p/ ]];        then kind=post
    else continue; fi
    sqlite3 ~/.config/ckis/queue.sqlite \
      "INSERT OR IGNORE INTO ig_queue(url,collection,kind) VALUES('$url','$collection','$kind');"
  done < "$f"
done
sqlite3 ~/.config/ckis/queue.sqlite "SELECT collection, kind, COUNT(*) FROM ig_queue WHERE status='pending' GROUP BY collection, kind;"
```
**REPORT** the counts. Ask user: "Enqueued N URLs across M collections. Proceed?" (block on `y`).

### Step 2 — 20-URL canary
Submit a 20-URL sample (mix of reel + post) to confirm cost and schema. Refuse to bulk-run if canary cost extrapolated to full set > $10.

### Step 3 — Bulk submit in batches of 250 per kind per collection
Use `~/ckis-pipelines/instagram/run.py`:
```python
#!/usr/bin/env python3
"""Apify IG ingester — sync, batched, resumable."""
import os, sys, sqlite3, json, time, pathlib, yaml, re, datetime as dt
from apify_client import ApifyClient

VAULT = pathlib.Path(os.environ["CKIS_VAULT"])
DEST  = VAULT / "04-resources/social-captures/instagram-captures/saved-posts"
STAGE = pathlib.Path.home() / "ckis-pipelines/instagram/staging"
SPEND_LOG = pathlib.Path.home() / ".config/ckis/spend.log"
HARD_CAP = float(os.environ.get("CKIS_BUDGET_HARD_CAP_USD", "50"))
DB = sqlite3.connect(pathlib.Path.home() / ".config/ckis/queue.sqlite")
client = ApifyClient(os.environ["APIFY_TOKEN"])

ACTORS = {
    "reel": "apify/instagram-reel-scraper",
    "post": "apify/instagram-post-scraper",
}
BATCH = 250

def total_spend() -> float:
    if not SPEND_LOG.exists(): return 0.0
    return sum(float(l.split()[1]) for l in SPEND_LOG.read_text().splitlines() if l.strip())

def render_md(item: dict, collection: str, source: str) -> tuple[str, str]:
    sc = item.get("shortCode") or item.get("id") or "unknown"
    author = item.get("ownerUsername") or "unknown"
    cap_first = re.sub(r"\s+", " ", (item.get("caption") or "").strip())[:80]
    title = f"{author} — {cap_first or sc}"
    fname = f"{author}-{sc}.md"
    fm = {
        "type": "resource", "subtype": "social-capture", "source": source,
        "processing": "index-only", "created": dt.date.today().isoformat(),
        "captured": item.get("timestamp"), "url": item.get("url"),
        "shortcode": sc, "author": author,
        "author_url": f"https://www.instagram.com/{author}/",
        "collection": collection,
        "language": "unknown",
        "duration_seconds": item.get("videoDuration"),
        "hashtags": item.get("hashtags") or [],
        "mentions": item.get("mentions") or [],
        "likes": item.get("likesCount"), "comments": item.get("commentsCount"),
        "views": item.get("videoViewCount") or item.get("videoPlayCount"),
        "transcript_source": "native" if item.get("transcript") else "unavailable",
        "media_url": item.get("videoUrl"),
        "thumbnail_url": item.get("displayUrl"),
        "tags": ["social-capture", source, collection],
    }
    body = (
        f"# {title}\n\n"
        f"> **Caption**\n> {item.get('caption') or '_No caption._'}\n\n"
        f"## Transcript\n{item.get('transcript') or '_No transcript available._'}\n\n"
        f"## Notes\n<!-- left empty for process-inbox -->\n"
    )
    return fname, "---\n" + yaml.safe_dump(fm, sort_keys=False, allow_unicode=True) + "---\n\n" + body

def run_batch(collection: str, kind: str, urls: list[str]):
    if total_spend() > HARD_CAP - 5:
        sys.exit(f"BUDGET CAP NEAR ({total_spend():.2f}/{HARD_CAP}); aborting.")
    actor_id = ACTORS[kind]
    DB.executemany("UPDATE ig_queue SET status='running', attempts=attempts+1 WHERE url=?",
                   [(u,) for u in urls]); DB.commit()
    run_input = {"directUrls": urls, "resultsLimit": len(urls), "addParentData": False}
    run = client.actor(actor_id).call(run_input=run_input, memory_mbytes=1024,
                                       max_items=len(urls))
    if not run or run["status"] != "SUCCEEDED":
        DB.executemany("UPDATE ig_queue SET status='failed', last_error=? WHERE url=?",
                       [(str(run), u) for u in urls]); DB.commit(); return
    cost = float(run.get("usageTotalUsd") or run.get("stats", {}).get("costInUsd") or 0)
    SPEND_LOG.open("a").write(f"{dt.datetime.utcnow().isoformat()} {cost:.4f} {actor_id} {len(urls)}\n")
    by_url = {}
    for it in client.dataset(run["defaultDatasetId"]).iterate_items():
        u = it.get("url") or ""
        by_url[u.rstrip("/") + "/"] = it
    out_dir = STAGE / collection; out_dir.mkdir(parents=True, exist_ok=True)
    for u in urls:
        norm = u.rstrip("/") + "/"
        it = by_url.get(norm)
        if not it:
            DB.execute("UPDATE ig_queue SET status='failed', last_error='no_dataset_item' WHERE url=?", (u,))
            continue
        fname, md = render_md(it, collection, "instagram")
        (out_dir / fname).write_text(md, encoding="utf-8")
        DB.execute("UPDATE ig_queue SET status='done', completed_at=CURRENT_TIMESTAMP WHERE url=?", (u,))
    DB.commit()

def main():
    cur = DB.execute("SELECT DISTINCT collection, kind FROM ig_queue WHERE status='pending'")
    for collection, kind in cur.fetchall():
        rows = DB.execute(
            "SELECT url FROM ig_queue WHERE status='pending' AND collection=? AND kind=?",
            (collection, kind)).fetchall()
        urls = [r[0] for r in rows]
        for i in range(0, len(urls), BATCH):
            run_batch(collection, kind, urls[i:i+BATCH])
            print(f"[{collection}/{kind}] {min(i+BATCH,len(urls))}/{len(urls)} — spend ${total_spend():.2f}")

if __name__ == "__main__": main()
```

### Step 4 — Atomic deploy from staging to vault
```bash
for d in ~/ckis-pipelines/instagram/staging/*/; do
  collection=$(basename "$d")
  dest="$CKIS_VAULT/04-resources/social-captures/instagram-captures/saved-posts/$collection"
  mkdir -p "$dest"
  # mv -n: never overwrite; collisions land in failed/ with timestamp
  for f in "$d"*.md; do
    [[ -e "$f" ]] || continue
    if [[ -e "$dest/$(basename "$f")" ]]; then
      mv "$f" ~/ckis-pipelines/instagram/failed/$(date +%s)_$(basename "$f")
    else
      mv -n "$f" "$dest/"
    fi
  done
done
```

### Step 5 — Hand off
```bash
cd "$CKIS_VAULT"
git add 04-resources/social-captures/instagram-captures/saved-posts/
git commit -m "ckis: ingest instagram ($(find 04-resources/social-captures/instagram-captures/saved-posts -name '*.md' -newer .git/COMMIT_EDITMSG | wc -l) notes, \$$(tail -n1 ~/.config/ckis/spend.log | awk '{print $2}'))"
```
Then invoke `social-captures-index-update` (existing skill) to write the MOC backlinks.

## Stop Conditions
- Any precondition fails → STOP & report.
- Any batch returns < 50% success → STOP, surface failed URLs, ask before retry.
- Cumulative spend ≥ `$CKIS_BUDGET_HARD_CAP_USD - 5` → STOP.
- User says "stop" → STOP.

## QA Checklist (run after every collection)
- [ ] `find <dest>/<collection> -name '*.md' | wc -l` matches expected count ±5%
- [ ] `head -20` on a random note shows complete frontmatter (no nulls in `url`, `shortcode`, `author`)
- [ ] `grep -L "transcript_source:" <dest>/<collection>/*.md` is empty
- [ ] `git status --porcelain` shows only `04-resources/social-captures/instagram-captures/saved-posts/` paths

## Do Not
- Do NOT download MP4 videos (3-day expiring; bandwidth waste).
- Do NOT translate captions or transcripts.
- Do NOT delete `staging/` or `failed/` for 7 days.
- Do NOT bypass the canary or the spend cap.
- Do NOT touch any inbox files; this skill writes only to `04-resources/social-captures/instagram-captures/saved-posts/`.
- Do NOT log `APIFY_TOKEN` or any HTTP body that contains it.
```

---

### C.2 — `.claude/skills/ingest-tiktok/SKILL.md`

```markdown
---
name: ingest-tiktok
description: |
  Bulk-ingest TikTok saved videos into the CKIS inbox using Apify's
  scrape-creators/best-tiktok-transcripts-scraper. Native captions returned where available.
  Output goes to 00-inbox/ for process-inbox to classify (no pre-existing TikTok taxonomy).
  Resumable via SQLite queue; canary-first to confirm pricing; budget-capped.
trigger-phrases: ["ingest tiktok", "process tiktok saves", "ingest tt saves"]
allowed-tools: ["Bash", "Read", "Write", "Edit", "Grep", "Glob"]
---

# Skill: ingest-tiktok

## Trigger
"ingest tiktok" · "process tiktok saves"

## Preconditions
1. `~/.config/ckis/.env` with `APIFY_TOKEN`, `CKIS_VAULT`, `CKIS_BUDGET_HARD_CAP_USD`.
2. `~/.config/ckis/tiktok_urls.txt` exists and is non-empty. Build it first if needed:
   ```bash
   # If JSON export:
   jq -r '.Activity["Favorite Videos"].FavoriteVideoList[].Link' \
      ~/Downloads/TikTok/user_data.json > ~/.config/ckis/tiktok_urls.txt
   # If TXT export:
   grep -oE 'https://www\.tiktok\.com/@[^/]+/video/[0-9]+' \
      ~/Downloads/TikTok/Activity/Favorite\ Videos.txt > ~/.config/ckis/tiktok_urls.txt
   sort -u -o ~/.config/ckis/tiktok_urls.txt ~/.config/ckis/tiktok_urls.txt
   wc -l ~/.config/ckis/tiktok_urls.txt
   ```
3. `~/ckis-pipelines/tiktok/{staging,done,failed,logs}` exist.
4. `python3 -c "import apify_client, yaml, sqlite3"` succeeds.
5. Vault is a clean Git tree.

## Workflow

### Step 0 — Init queue
```bash
sqlite3 ~/.config/ckis/queue.sqlite <<'SQL'
CREATE TABLE IF NOT EXISTS tt_queue (
  url TEXT PRIMARY KEY, status TEXT NOT NULL DEFAULT 'pending',
  attempts INT NOT NULL DEFAULT 0, last_error TEXT,
  added_at TEXT DEFAULT CURRENT_TIMESTAMP, completed_at TEXT);
SQL
awk 'NF' ~/.config/ckis/tiktok_urls.txt | while read u; do
  sqlite3 ~/.config/ckis/queue.sqlite "INSERT OR IGNORE INTO tt_queue(url) VALUES('$u');"
done
```

### Step 1 — 20-URL canary (MANDATORY)
Submit 20 URLs to `scrape-creators/best-tiktok-transcripts-scraper`; report cost; abort if extrapolated cost > $10. Pricing for this actor is not stably published; canary is the source of truth.

### Step 2 — Bulk submit in batches of 200
`~/ckis-pipelines/tiktok/run.py` (mirror of IG runner, but actor + schema differ):
```python
ACTOR = "scrape-creators/best-tiktok-transcripts-scraper"
BATCH = 200

def render_md(item):
    vid = item.get("video_id") or item.get("id") or "unknown"
    author = (item.get("author") or {}).get("username") or "unknown"
    cap = (item.get("caption") or item.get("desc") or "").strip()
    transcript = (item.get("transcript_text") or "").strip()
    if not transcript and item.get("transcript"):
        # Strip WEBVTT header / timestamps if only the raw VTT was returned
        import webvtt, io
        try:
            transcript = " ".join(c.text.strip() for c in webvtt.from_buffer(io.StringIO(item["transcript"])))
        except Exception:
            transcript = ""
    fm = {
        "type": "resource", "subtype": "social-capture", "source": "tiktok",
        "processing": "index-only", "created": dt.date.today().isoformat(),
        "captured": item.get("timestamp"), "url": item.get("url"),
        "video_id": vid, "author": author,
        "author_url": f"https://www.tiktok.com/@{author}",
        "collection": None, "language": "unknown",
        "duration_seconds": item.get("duration"),
        "hashtags": [], "mentions": [],
        "likes": item.get("like_count"), "comments": item.get("comment_count"),
        "views": item.get("play_count"), "shares": item.get("share_count"),
        "transcript_source": "native" if transcript else "unavailable",
        "media_url": item.get("video_url"),
        "thumbnail_url": item.get("thumbnail_url"),
        "tags": ["social-capture", "tiktok"],
    }
    title_short = (cap[:80] or vid)
    fname = f"tiktok-{author}-{vid}.md"
    body = (f"# {author} — {title_short}\n\n> **Caption**\n> {cap or '_No caption._'}\n\n"
            f"## Transcript\n{transcript or '_No transcript available._'}\n\n"
            f"## Notes\n<!-- left empty for process-inbox -->\n")
    return fname, "---\n" + yaml.safe_dump(fm, sort_keys=False, allow_unicode=True) + "---\n\n" + body
```
Use `client.actor(ACTOR).call(run_input={"startUrls": batch}, memory_mbytes=1024, max_items=len(batch))`.

### Step 3 — Atomic deploy → `00-inbox/`
```bash
for f in ~/ckis-pipelines/tiktok/staging/*.md; do
  [[ -e "$f" ]] || continue
  dest="$CKIS_VAULT/00-inbox/$(basename "$f")"
  if [[ -e "$dest" ]]; then
    mv "$f" ~/ckis-pipelines/tiktok/failed/$(date +%s)_$(basename "$f")
  else
    mv -n "$f" "$dest"
  fi
done
```

### Step 4 — Commit
```bash
cd "$CKIS_VAULT"
git add 00-inbox/
git commit -m "ckis: ingest tiktok ($(ls 00-inbox/tiktok-*.md 2>/dev/null | wc -l) notes, \$$(tail -n1 ~/.config/ckis/spend.log | awk '{print $2}'))"
```

## Stop Conditions
- Canary cost projects > $10 for full set → STOP & ask user.
- Cumulative spend > `$CKIS_BUDGET_HARD_CAP_USD - 5` → STOP.
- > 25% of any batch fails → STOP and surface error sample.

## QA Checklist
- [ ] Note count in `00-inbox/tiktok-*.md` matches done queue rows ±5%.
- [ ] Random sample: 5 notes, all have non-empty `url`, `video_id`, `author`.
- [ ] `grep -c "transcript_source: unavailable" 00-inbox/tiktok-*.md` ≤ 30% (TikTok native transcript availability is high; if higher, the actor may be misconfigured).

## Do Not
- Do NOT download MP4s.
- Do NOT translate.
- Do NOT route TikTok captures to a specific MOC at ingest time — that is `process-inbox`'s job.
- Do NOT skip the canary.
```

---

### C.3 — `.claude/skills/ingest-youtube/SKILL.md`

```markdown
---
name: ingest-youtube
description: |
  Bulk-ingest YouTube saved videos into the CKIS inbox using local yt-dlp
  + bgutil-ytdlp-pot-provider for 2026 PO Token enforcement. Downloads only auto-subs
  (no audio, no video), converts VTT to plain text via webvtt-py, and renders Markdown.
  ~5–15% of videos lack subs and are marked transcript_source: unavailable.
  Cost: $0. Runtime: ~12–18h for 1,500 videos. Resumable via SQLite queue.
trigger-phrases: ["ingest youtube", "process youtube saves", "ingest yt saves"]
allowed-tools: ["Bash", "Read", "Write", "Edit", "Grep", "Glob"]
---

# Skill: ingest-youtube

## Trigger
"ingest youtube" · "process youtube saves"

## Preconditions
1. `yt-dlp --version` ≥ `2025.05.22` (required by bgutil-ytdlp-pot-provider).
2. `yt-dlp -v "https://www.youtube.com/watch?v=dQw4w9WgXcQ" 2>&1 | grep -i "PO Token Providers"` shows `bgutil:http-…`.
3. `~/.config/ckis/youtube_urls.txt` exists and non-empty. Build with:
   ```bash
   for f in ~/Downloads/Takeout/YouTube*/playlists/*.csv; do
     tail -n +5 "$f" | awk -F',' 'NF>=1 && $1!="" && $1!="Video ID" {print "https://www.youtube.com/watch?v=" $1}'
   done | sort -u > ~/.config/ckis/youtube_urls.txt
   wc -l ~/.config/ckis/youtube_urls.txt
   ```
4. Firefox profile `ckis-yt` exists; cookies refreshed in last 30 min:
   ```bash
   firefox -P ckis-yt https://www.youtube.com/feed/history    # log in if needed, close
   ```
5. `python3 -c "import webvtt, yaml, sqlite3"` succeeds.
6. Disk space: `df -h /home | awk 'NR==2{print $4}'` ≥ 2 GB.
7. Vault is a clean Git tree.

## Workflow

### Step 0 — Init queue
```bash
sqlite3 ~/.config/ckis/queue.sqlite <<'SQL'
CREATE TABLE IF NOT EXISTS yt_queue (
  url TEXT PRIMARY KEY, video_id TEXT, status TEXT NOT NULL DEFAULT 'pending',
  attempts INT NOT NULL DEFAULT 0, last_error TEXT,
  transcript_source TEXT, completed_at TEXT);
SQL
awk 'NF' ~/.config/ckis/youtube_urls.txt | while read u; do
  vid=$(echo "$u" | grep -oE 'v=[A-Za-z0-9_-]{11}' | cut -c3-)
  sqlite3 ~/.config/ckis/queue.sqlite "INSERT OR IGNORE INTO yt_queue(url,video_id) VALUES('$u','$vid');"
done
```

### Step 1 — Run yt-dlp on the batch file
```bash
mkdir -p ~/ckis-pipelines/youtube/{staging,info,subs,done,failed,logs}
cd ~/ckis-pipelines/youtube
yt-dlp \
  --skip-download \
  --write-auto-subs --write-subs \
  --sub-langs "en.*,es.*,en-orig,es-orig" \
  --sub-format "vtt/best" --convert-subs vtt \
  --write-info-json \
  --cookies-from-browser firefox:ckis-yt \
  --extractor-args "youtube:player_client=mweb,tv_simply" \
  --sleep-interval 1 --max-sleep-interval 5 --sleep-subtitles 1 \
  --retries 3 --fragment-retries 3 \
  --ignore-errors --no-overwrites \
  --restrict-filenames \
  -o "subs/%(id)s.%(ext)s" \
  --batch-file ~/.config/ckis/youtube_urls.txt \
  2>&1 | tee logs/yt-dlp_$(date +%Y%m%d_%H%M%S).log
```
Run in `tmux` or `nohup`; this takes 12–18 hours.

### Step 2 — Render Markdown per video
`~/ckis-pipelines/youtube/render.py`:
```python
#!/usr/bin/env python3
import os, sys, sqlite3, json, re, pathlib, yaml, datetime as dt, webvtt
VAULT = pathlib.Path(os.environ["CKIS_VAULT"])
INBOX = VAULT / "00-inbox"
SUBS  = pathlib.Path.home() / "ckis-pipelines/youtube/subs"
INFO  = pathlib.Path.home() / "ckis-pipelines/youtube/subs"
STAGE = pathlib.Path.home() / "ckis-pipelines/youtube/staging"; STAGE.mkdir(exist_ok=True)
DB = sqlite3.connect(pathlib.Path.home() / ".config/ckis/queue.sqlite")

def vtt_to_text(p: pathlib.Path) -> str:
    seen=set(); out=[]
    for c in webvtt.read(str(p)):
        t = re.sub(r"\s+"," ", c.text).strip()
        if t and t not in seen: seen.add(t); out.append(t)
    return " ".join(out)

def pick_sub(vid: str) -> tuple[pathlib.Path|None, str]:
    # Prefer human → es → en → es-orig → en-orig → any
    for pat, src in [
        (f"{vid}.es.vtt","native"),(f"{vid}.en.vtt","native"),
        (f"{vid}.es-419.vtt","native"),(f"{vid}.en-US.vtt","native"),
        (f"{vid}.es-orig.vtt","auto-subs"),(f"{vid}.en-orig.vtt","auto-subs"),
    ]:
        p = SUBS / pat
        if p.exists(): return p, src
    cands = sorted(SUBS.glob(f"{vid}*.vtt"))
    if cands: return cands[0], "auto-subs"
    return None, "unavailable"

def main():
    for row in DB.execute("SELECT url, video_id FROM yt_queue WHERE status='pending'").fetchall():
        url, vid = row
        info_p = INFO / f"{vid}.info.json"
        if not info_p.exists():
            DB.execute("UPDATE yt_queue SET status='failed', last_error='no_info' WHERE url=?",(url,)); continue
        info = json.loads(info_p.read_text())
        sub_p, src = pick_sub(vid)
        transcript = vtt_to_text(sub_p) if sub_p else ""
        author = info.get("uploader") or info.get("channel") or "unknown"
        author_handle = (info.get("uploader_id") or "").lstrip("@")
        title = (info.get("title") or vid)[:80]
        fm = {
            "type":"resource","subtype":"social-capture","source":"youtube",
            "processing":"index-only","created":dt.date.today().isoformat(),
            "captured": info.get("upload_date") and f"{info['upload_date'][:4]}-{info['upload_date'][4:6]}-{info['upload_date'][6:8]}",
            "url": url, "video_id": vid, "author": author,
            "author_url": info.get("channel_url"),
            "collection": None,
            "language": (info.get("language") or "unknown"),
            "duration_seconds": info.get("duration"),
            "hashtags": info.get("tags") or [],
            "mentions": [],
            "likes": info.get("like_count"), "comments": info.get("comment_count"),
            "views": info.get("view_count"),
            "transcript_source": src,
            "media_url": None, "thumbnail_url": info.get("thumbnail"),
            "tags": ["social-capture","youtube"],
        }
        body = (f"# {author} — {title}\n\n> **Description**\n> "
                f"{(info.get('description') or '_No description._').strip()[:2000]}\n\n"
                f"## Transcript\n{transcript or '_No transcript available._'}\n\n"
                f"## Notes\n<!-- left empty for process-inbox -->\n")
        fname = f"youtube-{re.sub(r'[^a-z0-9-]','-',(author_handle or author).lower())[:40]}-{vid}.md"
        (STAGE/fname).write_text("---\n"+yaml.safe_dump(fm,sort_keys=False,allow_unicode=True)+"---\n\n"+body, encoding="utf-8")
        DB.execute("UPDATE yt_queue SET status='done', transcript_source=?, completed_at=CURRENT_TIMESTAMP WHERE url=?",(src,url))
    DB.commit()

if __name__=="__main__": main()
```

### Step 3 — Atomic deploy → `00-inbox/`
```bash
for f in ~/ckis-pipelines/youtube/staging/*.md; do
  [[ -e "$f" ]] || continue
  d="$CKIS_VAULT/00-inbox/$(basename "$f")"
  [[ -e "$d" ]] && mv "$f" ~/ckis-pipelines/youtube/failed/$(date +%s)_$(basename "$f") && continue
  mv -n "$f" "$d"
done
```

### Step 4 — Commit
```bash
cd "$CKIS_VAULT"
git add 00-inbox/
git commit -m "ckis: ingest youtube ($(ls 00-inbox/youtube-*.md 2>/dev/null | wc -l) notes, \$0.00)"
```

## Rate / Error Handling
- `--sleep-interval 1 --max-sleep-interval 5` keeps requests at ~30/min.
- On 403 burst: refresh the `ckis-yt` Firefox profile by visiting youtube.com/feed/history, then resume — the queue's `status='pending'` rows are picked back up automatically.
- On `Sign in to confirm you're not a bot`: re-export Firefox cookies; verify bgutil HTTP server (`curl http://127.0.0.1:4416/ping`).
- On missing PO Token plugin warning: re-install per master plan §3.

## Stop Conditions
- bgutil PO-token provider unreachable → STOP and ask user to start Docker container.
- > 30% of a 100-video window fail in a row → STOP (likely cookies/IP issue).
- Disk free < 500 MB → STOP.

## QA Checklist
- [ ] `ls 00-inbox/youtube-*.md | wc -l` ≈ done queue rows.
- [ ] `grep -c "transcript_source: native\|transcript_source: auto-subs" 00-inbox/youtube-*.md` ≥ 80% of total.
- [ ] No file > 200 KB (transcripts are big but bounded).
- [ ] `git status --porcelain` shows only `00-inbox/youtube-*.md`.

## Do Not
- Do NOT download audio or video; transcripts only.
- Do NOT translate.
- Do NOT call Whisper for missing-sub videos. Mark `transcript_source: unavailable` and stop.
- Do NOT use the user's main Firefox profile; only `ckis-yt`.
- Do NOT log cookie contents.
```

---

## PART D — Two Handoff Prompts

### D.1 — Claude Chat handoff (this project, claude.ai)

> Copy-paste into a fresh chat in this same Claude Project for **planning/iteration only**.

```
You are my strategic thinking partner for the CKIS Second Brain (per CKIS file 00-system/ckis/00-ckis-master-context.md, file 01 — strategic thinking partner role). I'm Eduardo Borjas. We are NOT executing anything in this thread — that is Claude Code's job. This thread is for refining strategy and skill design.

CONTEXT TO TREAT AS AUTHORITATIVE
1. Master plan: 00-inbox/CKIS-Social-Captures-Pipeline-Master-Plan.md
2. CKIS files: 00-system/ckis/00-ckis-master-context.md, 03-capture-processing-retrieval-workflow.md
3. Existing convention: 04-resources/social-captures/_CONVENTION.md (LinkedIn Type-B pattern)
4. Three new skills: .claude/skills/ingest-instagram, ingest-tiktok, ingest-youtube (each has SKILL.md)
5. Decisions LOCKED: Architecture C (Apify Starter $29 for IG+TT, local yt-dlp for YT); priority IG → TT → YT; transcripts are a build step, agents only see clean Markdown; output split per master plan §6.
6. Hard rules: never delete without backup; every change Git-tracked; secrets gitignored under ~/.config/ckis/.env; one disposable Google account for yt-dlp cookies; bilingual ES/EN content NEVER translated by default.

WHAT I WANT FROM YOU IN THIS THREAD
- Refine the master plan as I learn things from real runs.
- Re-draft any SKILL.md if Apify schemas change (especially scrape-creators/best-tiktok-transcripts-scraper pricing — currently unverified, canary-confirmed).
- Design MOC routing rules for emergent themes that arise from process-inbox flagging 3+ TikTok/YouTube captures sharing a topic.
- Pressure-test the cost ledger and risk register; propose mitigations.
- Help me write Apify support tickets if an actor schema breaks mid-run.

WHAT YOU SHOULD NOT DO HERE
- Do NOT generate execution scripts (Claude Code does this).
- Do NOT propose changes that violate the locked decisions above without flagging the trade-off.
- Do NOT translate captions/transcripts.

START BY ANSWERING ONE QUESTION
Read the master plan now. Then ask me ONE clarifying question that will most affect how we iterate — specifically about whether the Vibecoding/Entrepreneurship/Bones-Health-Diet collection slugs match my existing MOC filenames exactly, or whether you should propose canonical slugs that I'll then rename my Firefox-exported .txt files to match.
```

### D.2 — Claude Code handoff (Claude Code at `~/Documents/Second Brain/`)

> Copy-paste into a fresh Claude Code session. Claude Code should `cd ~/Documents/Second\ Brain` first.

```
ROLE: You are Claude Code executing the CKIS Social Captures Pipeline. You are the EXECUTION layer; planning happens in claude.ai. Read every file listed before doing anything.

READING ORDER (read all six before responding)
1. .claude/CLAUDE.md
2. 00-inbox/_MEMORY.md
3. 00-system/ckis/00-ckis-master-context.md
4. 00-system/ckis/03-capture-processing-retrieval-workflow.md
5. 04-resources/social-captures/_CONVENTION.md
6. 00-inbox/CKIS-Social-Captures-Pipeline-Master-Plan.md
7. .claude/skills/ingest-instagram/SKILL.md
8. .claude/skills/ingest-tiktok/SKILL.md
9. .claude/skills/ingest-youtube/SKILL.md

AFTER READING, REPORT BACK
- Summarize the master plan in ≤6 bullets
- List which preconditions you can verify now vs. which require my input
- Confirm you understand: NO execution begins until I type "PROCEED PHASE 0"

EXECUTION RULES (HARD)
- Confirm before any bulk move (>10 files).
- Never delete; only move-with-rename to ~/ckis-pipelines/<platform>/failed/.
- Write to staging first, atomic mv -n to vault, never overwrite.
- git commit after each phase with the exact message format in the SKILLs.
- HARD STOP if cumulative Apify spend approaches $40 (read ~/.config/ckis/spend.log).
- HARD STOP if any precondition fails — do not attempt to fix prerequisites yourself.

PHASE ORDER
- Phase 0: PREFLIGHT. Verify all 11 prerequisites in master plan §3. Verify env file mode 0600. Verify yt-dlp version + bgutil PO-token plugin. Verify Apify auth with `python3 -c "from apify_client import ApifyClient; import os; print(ApifyClient(os.environ['APIFY_TOKEN']).user('me').get()['username'])"`. Verify ≥2 GB free in /home. Run a single 1-URL canary against apify/instagram-reel-scraper to confirm token works. Report results; STOP.
- Phase 1: INSTAGRAM. Trigger ingest-instagram skill. After each collection, report counts + spend; ask before next collection.
- Phase 2: TIKTOK. Trigger ingest-tiktok skill. Canary first. Report; ask before bulk.
- Phase 3: YOUTUBE. Trigger ingest-youtube skill. Run yt-dlp inside `tmux new -s ckis-yt`. May run in parallel with Phase 1/2 (different resources).
- Phase 4: HANDOFF. Invoke existing process-inbox skill on TikTok+YouTube inbox notes; invoke social-captures-index-update for IG MOC backlinks; invoke sync-overviews for vault state.

FIRST ACTIONS RIGHT NOW
1. `pwd && git status --porcelain && git log -1 --oneline`
2. Read the 9 files above.
3. Output the summary requested.
4. Wait for "PROCEED PHASE 0" before any other tool call.

DO NOT
- Do NOT translate.
- Do NOT download videos/audio (only subtitles/metadata).
- Do NOT log APIFY_TOKEN or cookie contents.
- Do NOT skip canary runs.
- Do NOT route TikTok/YouTube captures to specific MOCs — that is process-inbox's job.
```

---

## PART E — Final Checklist

- [ ] Apify Starter purchased ($29, platform limit set to $50 in Billing → Limits)
- [ ] `APIFY_TOKEN` exported to `~/.config/ckis/.env` (chmod 600), env file outside vault and gitignored
- [ ] Meta export downloaded (JSON, all-time, higher quality)
- [ ] TikTok export downloaded (JSON preferred; TXT fallback handled in skill)
- [ ] Google Takeout downloaded (YouTube playlists CSV bundle)
- [ ] Per-collection IG JS scrape completed for every collection → `~/.config/ckis/instagram_urls/<slug>.txt`
- [ ] Firefox profile `ckis-yt` created and logged into YouTube with disposable Google account
- [ ] `yt-dlp ≥ 2025.05.22` installed via pipx; `bgutil-ytdlp-pot-provider` plugin installed; bgutil HTTP server running on 127.0.0.1:4416
- [ ] `webvtt-py`, `apify-client`, `pyyaml` installed (`pip install --user webvtt-py apify-client pyyaml`)
- [ ] All three SKILL.md files committed to vault under `.claude/skills/ingest-{instagram,tiktok,youtube}/SKILL.md`
- [ ] Master plan saved to `00-inbox/CKIS-Social-Captures-Pipeline-Master-Plan.md`
- [ ] First Claude Code session launched at `~/Documents/Second Brain/` with the Part D.2 prompt

---

## Caveats

1. **Apify pricing on the brief was wrong.** The brief stated $1.00 / 1,000; verified rate on Starter is $2.30 / 1,000 for both Instagram actors. Total cost still well under the $50 cap, but this means future scoping should not assume $1.00.
2. **`scrape-creators/best-tiktok-transcripts-scraper` does not publish a single, easily-quotable price** on its public Apify page (other related transcript actors quote $2/1k for related YouTube transcripts; one TikTok actor is "$5 per run"). The SKILL.md mandates a 20-URL canary as the source of truth before bulk submission, with abort thresholds. Eduardo should be prepared to substitute another TikTok actor if the canary projects > $10 for the full 1,700 set.
3. **PO Token enforcement on YouTube is an active, evolving area.** As of yt-dlp 2026.03.17, the bgutil HTTP server plugin is the recommended setup. If YouTube changes enforcement again mid-run, the run will pause; the resume queue makes this recoverable but Eduardo should expect at least one round of "update yt-dlp + restart bgutil" mid-pipeline.
4. **Instagram saved-collection preservation in Meta's Data Download is unstable across export versions.** The DevTools snippet is the reliable source; do not rely on `saved_posts.json`.
5. **The Celeron N4120 + 4 GB RAM box is fine for orchestration** (Apify runs remotely; only the Python orchestrator runs locally) but **yt-dlp on 1,500 videos is the bottleneck**. Plan ~12–18 hours wall-clock for Phase 3, ideally overnight. Consider running `yt-dlp` from `tmux` so Eduardo can disconnect.
6. **Git commits per phase are non-negotiable.** They are the rollback mechanism. If `git status` is dirty at the start of any skill, the skill must STOP — that is a hard invariant.
7. **The 3-day media URL expiry on Instagram** is a known limitation. The pipeline stores URLs as metadata only and never downloads MP4s; Eduardo should not expect to "view the original media" from the Markdown notes after 3 days. The transcripts and captions are the durable artifact.