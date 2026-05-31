/**
 * Deterministic POSIX exit codes. Stable contract — documented in AGENTS.md,
 * README, and surfaced via `magnus manifest`. Do not renumber.
 */
export const ExitCode = {
  Success: 0,
  Error: 1,
  Usage: 2,
  MissingDependency: 3,
  Network: 4,
  Config: 5,
  Budget: 6,
  Partial: 7,
  Empty: 8,
  Interrupted: 130,
} as const;

export type ExitCodeName = keyof typeof ExitCode;
export type ExitCodeValue = (typeof ExitCode)[ExitCodeName];

/** Human-readable descriptions, reused by the manifest generator. */
export const ExitCodeDescriptions: Record<ExitCodeName, string> = {
  Success: 'success',
  Error: 'unexpected/internal error',
  Usage: 'usage error (bad args/flags, or prompt needed without --yes)',
  MissingDependency: 'missing dependency (yt-dlp / ffmpeg / bgutil)',
  Network: 'network/download failure',
  Config: 'config/auth error (e.g. missing APIFY_TOKEN)',
  Budget: 'budget cap reached / canary aborted',
  Partial: 'partial success (some items failed)',
  Empty: 'nothing to do (empty input/queue)',
  Interrupted: 'interrupted (SIGINT)',
};

/**
 * Typed error that carries the exit code to use and an optional agent hint.
 * Thrown anywhere; caught by the CLI bootstrap which renders it (human or JSON)
 * and exits with `code`.
 */
export class MagnusError extends Error {
  readonly code: ExitCodeValue;
  readonly errorCode: string;
  readonly hint?: string;

  constructor(
    message: string,
    opts: { code?: ExitCodeValue; errorCode?: string; hint?: string } = {},
  ) {
    super(message);
    this.name = 'MagnusError';
    this.code = opts.code ?? ExitCode.Error;
    this.errorCode = opts.errorCode ?? 'E_GENERIC';
    this.hint = opts.hint;
  }
}
