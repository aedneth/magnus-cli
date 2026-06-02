# Contributing to Magnus

Thanks for your interest in improving Magnus! This guide covers the basics.

## Development setup

```bash
git clone https://github.com/eduardoborjas/magnus-cli.git
cd magnus-cli
npm install
npm run build
npm test
```

You'll also need `yt-dlp` and `ffmpeg` on your `PATH` to exercise download paths.
Run `magnus doctor` (or `node dist/cli.js doctor`) to check.

## Project conventions

- **TypeScript + ESM**, Node ≥ 20. Source in `src/`, tests in `test/`.
- **The command registry (`src/registry.ts`) is the single source of truth.** The
  Commander CLI, the `manifest` output, and the MCP server are all derived from it —
  add a command there, not in three places.
- **Agent-native is an acceptance criterion, not an add-on.** Every command must support
  `--json` (versioned envelope), `--yes`, deterministic exit codes, and must never
  require a TTY in agent mode. Add an agent-mode test for any new command.
- **Never download the expiring MP4** in capture flows — store `media_url` as metadata only.
- **Never log secrets** (`APIFY_TOKEN`, cookies). Route everything through `util/redact`.

## Before opening a PR

```bash
npm run lint
npm run typecheck
npm test
npm run format:check
```

Add a changeset for user-facing changes:

```bash
npx changeset
```

## Commit / PR style

- Keep PRs focused. Reference any related issue.
- Describe the change and how you verified it. Include `--json` output samples for new
  command behavior where relevant.

## License of contributions

By contributing, you agree that your contributions are licensed under the project's
**AGPL-3.0-or-later** license, and that the maintainer may also offer them under the
**commercial license** (see [`LICENSE-COMMERCIAL.md`](./LICENSE-COMMERCIAL.md)) as part
of the project's dual-licensing model.
