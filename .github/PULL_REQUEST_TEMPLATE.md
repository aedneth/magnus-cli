## Summary

<!-- What does this change and why? -->

## Related issue

<!-- e.g. Closes #123 -->

## How I verified

<!-- Commands run, --json output samples, tests added -->

## Checklist

- [ ] `npm run lint && npm run typecheck && npm test` pass
- [ ] Agent-native preserved: new/changed commands support `--json`, `--yes`, and a
      deterministic exit code; no hidden TTY requirement
- [ ] Added/updated tests (including an agent-mode test where relevant)
- [ ] Added a changeset (`npx changeset`) for user-facing changes
- [ ] No secrets logged; capture flows never download the expiring MP4
