# Security Policy

## Supported versions

Magnus is pre-1.0. Security fixes target the latest released `0.x` minor version.

## Reporting a vulnerability

Please **do not** open a public issue for security vulnerabilities.

Email **eduardoa.borjas@gmail.com** with:

- a description of the issue and its impact,
- steps to reproduce (proof of concept if possible),
- any suggested remediation.

You can expect an acknowledgement within **5 business days**. Coordinated disclosure is
appreciated; please give a reasonable window for a fix before any public disclosure.

## Handling of secrets

Magnus stores secrets (e.g. `APIFY_TOKEN`) in `~/.config/magnus/.env` with mode `600`
and **never** logs them or includes them in `--json` output. If you find a path that
leaks a secret into logs, stdout, error messages, or the spend ledger, treat it as a
security issue and report it privately.
