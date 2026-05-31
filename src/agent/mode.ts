/**
 * Resolves whether Magnus is running for a human (interactive TUI allowed) or an
 * agent/script (non-interactive, no color, no TUI, no prompts). This is the
 * single gate that enforces "zero hidden TTY requirements in agent mode".
 */

export interface GlobalOptions {
  json: boolean;
  yes: boolean;
  quiet: boolean;
  verbose: boolean;
  color: boolean;
  dryRun: boolean;
  configDir?: string;
}

export interface RuntimeMode {
  /** True when no interactive TUI / prompts may be used. */
  agent: boolean;
  json: boolean;
  yes: boolean;
  quiet: boolean;
  verbose: boolean;
  color: boolean;
  dryRun: boolean;
}

function envFlag(name: string): boolean {
  const v = process.env[name];
  return v === '1' || v === 'true';
}

/** Merge CLI flags with env vars and TTY detection into a single mode object. */
export function resolveMode(opts: GlobalOptions): RuntimeMode {
  const json = opts.json || envFlag('MAGNUS_JSON');
  const yes = opts.yes || envFlag('MAGNUS_YES');
  const isTty = Boolean(process.stdout.isTTY);
  const noColorEnv = Boolean(process.env.NO_COLOR);
  const ci = Boolean(process.env.CI);

  // Agent mode whenever output is machine-bound or there's no interactive terminal.
  const agent = json || !isTty || ci;

  return {
    agent,
    json,
    yes,
    quiet: opts.quiet,
    verbose: opts.verbose,
    color: opts.color && !noColorEnv && isTty && !json,
    dryRun: opts.dryRun,
  };
}
