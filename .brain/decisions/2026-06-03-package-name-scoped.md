---
type: decision
project: magnus-cli
status: adopted
date: 2026-06-03
reversal-cost: high
review-by:
tags: [decision, magnus-cli, npm, release]
---

# ADR-0004 — Publish as @aedneth/magnus-cli (scoped), bin `magnus`

## Decision

npm package name = **`@aedneth/magnus-cli`** (public scoped). Installed binary
stays **`magnus`**. `publishConfig.access = public`.

## Rationale

- Both unscoped names are **already owned by other people** on npm:
  `magnus-cli@1.0.7` and `magnus@0.30.0`. Neither is available.
- Scope `@aedneth` matches the GitHub org (`github.com/aedneth/magnus-cli`) and
  the npm account the publish token authenticates as (`npm whoami` → `aedneth`).
- Scoped name is free (registry 404) and namespaces the suite cleanly.
- The OPUS_BOOTSTRAP's decision #4 ("magnus-cli unscoped") was made before name
  availability was checked — this ADR records the corrected reality.

## Consequences

- Users install with `npm i -g @aedneth/magnus-cli`; the command is still
  `magnus`.
- package.json `homepage` / `repository` / `bugs` URLs corrected from the
  cloud-agent's wrong `eduardoborjas` username to `aedneth` (the v0.1.0 doc
  sweep missed package.json specifically).

See [[2026-06-03-milestone-scope]].
