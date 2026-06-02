# Agent integration guide

Magnus is a first-class tool for terminal AI agents. This file documents the contract
agents can rely on. It is intentionally stable.

## Discover commands

```bash
magnus manifest --json
```

Returns every command with its arguments, flags, JSON output schema reference, and the
exit codes it can return. Generated from the single command registry, so it never drifts
from the real CLI.

## Call commands non-interactively

Every command is non-interactive when:

- `stdout` is not a TTY (piped/redirected), **or**
- `--json` is passed, **or**
- `--yes` is passed, **or**
- `MAGNUS_JSON=1` / `MAGNUS_YES=1` is set in the environment.

In this mode Magnus never renders a TUI, never emits color, and never blocks on a prompt.
If an action genuinely needs a decision and no default/`--yes` is available, it exits with
code `2` and a hint naming the flag to pass — it does **not** hang.

## Output contract (`--json`)

Every command prints a single JSON object to **stdout** (human/progress text goes to
**stderr**):

```json
{
  "schemaVersion": 1,
  "command": "download",
  "ok": true,
  "data": {},
  "error": null,
  "meta": { "magnusVersion": "0.1.0", "durationMs": 0 }
}
```

On failure, `ok` is `false`, `data` is `null`, and `error` is
`{ "code": "...", "message": "...", "hint": "..." }`.

## Exit codes

| Code | Meaning |
| ---- | ------- |
| 0 | success |
| 1 | unexpected/internal error |
| 2 | usage error (bad args/flags, or prompt needed without `--yes`) |
| 3 | missing dependency (`yt-dlp` / `ffmpeg` / bgutil) |
| 4 | network/download failure |
| 5 | config/auth error (e.g. missing `APIFY_TOKEN`) |
| 6 | budget cap reached / canary aborted |
| 7 | partial success (some items failed) |
| 8 | nothing to do (empty input/queue) |
| 130 | interrupted (SIGINT) |

## MCP server

```bash
magnus mcp
```

Starts a stdio Model Context Protocol server exposing each command as a tool with a JSON
input schema. Point your agent's MCP client at this process.

## Composability examples

```bash
printf '%s\n' "$URL1" "$URL2" | magnus batch - --json | jq '.data.items[].status'
magnus doctor --json | jq '.data.dependencies'
magnus capture tiktok --input tt_urls.txt --yes --json
```
