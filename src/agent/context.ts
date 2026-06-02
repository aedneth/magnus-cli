import type { z } from 'zod';
import type { RuntimeMode } from './mode.js';
import type { Logger } from '../util/logger.js';
import type { AppConfig } from '../config/schema.js';
import type { ExitCodeName } from './exit.js';

/** What a command handler receives. */
export interface CommandContext {
  mode: RuntimeMode;
  log: Logger;
  config: AppConfig;
  /** Positional args, in declared order. */
  args: string[];
  /** Parsed command-specific options. */
  opts: Record<string, unknown>;
}

/** What a command handler returns. */
export interface CommandResult {
  /** Machine-readable payload placed in the `--json` envelope's `data`. */
  data: unknown;
  /** Final human summary printed to stdout in non-JSON mode. */
  human?: string;
  /** Exit code (default 0 on success). */
  exitCode?: number;
}

export interface ArgSpec {
  name: string;
  description: string;
  required: boolean;
  variadic?: boolean;
}

export interface FlagSpec {
  flags: string; // commander-style, e.g. "--soundtrack" or "--input <path>"
  description: string;
  /** Env var that also sets this flag, for discoverability. */
  env?: string;
}

/** A single command — the unit the registry holds and all interfaces derive from. */
export interface Command {
  name: string;
  summary: string;
  description?: string;
  args: ArgSpec[];
  flags: FlagSpec[];
  exitCodes: ExitCodeName[];
  examples?: string[];
  /** Zod schema describing MCP tool input (args + opts as a flat object). */
  inputSchema: z.ZodTypeAny;
  run(ctx: CommandContext): Promise<CommandResult>;
}
