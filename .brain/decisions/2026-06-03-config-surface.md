---
type: decision
project: magnus-cli
status: adopted
date: 2026-06-03
reversal-cost: medium
review-by:
tags: [decision, magnus-cli, config, security]
---

# ADR-0002 — Split config surface: config.json + .env (XDG)

## Decision

Two files under the XDG config dir (`~/.config/magnus/` via `env-paths`):

- **`config.json`** — non-secret prefs: output-folder templates, budget caps,
  canary size, batch sizes, vault path, `recmp3Source`, `inboxSubdir`.
- **`.env`** (mode `0600`) — secrets only: `APIFY_TOKEN`. Loaded by
  `loadSecrets()`, never serialized, never logged (passes through `redact()`).

## Rationale

- Separates concerns: prefs are safe to print (`magnus config list`); secrets
  never are. `config list` was explicitly fixed to not echo secrets.
- Mirrors `~/.config/ckis/.env` conventions already on the machine.
- `--config <dir>` overrides the whole directory for isolation (tests, multiple
  vaults); the SQLite handle is keyed per-path so isolation is real.

## Consequences

- Secret leakage guarded at three layers: `.env` 0600, `SECRET_KEYS` redaction,
  and Bearer/`key=VALUE` pattern redaction in `redactString()`.
- `APIFY_TOKEN` is read from env/.env only — never a CLI flag (wouldn't want it
  in shell history / `ps`).

See [[2026-06-03-language-single-stack-node-ts]].
