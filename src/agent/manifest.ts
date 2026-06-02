import type { Command } from './context.js';
import { ExitCode, ExitCodeDescriptions, type ExitCodeName } from './exit.js';
import { JSON_SCHEMA_VERSION } from './json.js';

export interface ManifestCommand {
  name: string;
  summary: string;
  description?: string;
  args: Array<{ name: string; description: string; required: boolean; variadic: boolean }>;
  flags: Array<{ flags: string; description: string; env?: string }>;
  exitCodes: Array<{ code: number; name: string; description: string }>;
  examples: string[];
}

export interface Manifest {
  schemaVersion: number;
  tool: string;
  version: string;
  description: string;
  jsonEnvelopeVersion: number;
  globalFlags: Array<{ flags: string; description: string; env?: string }>;
  exitCodes: Array<{ code: number; name: string; description: string }>;
  commands: ManifestCommand[];
}

const GLOBAL_FLAGS = [
  { flags: '--json', description: 'Emit a machine-readable envelope on stdout', env: 'MAGNUS_JSON' },
  { flags: '--yes, -y', description: 'Skip all prompts (assume yes / safe defaults)', env: 'MAGNUS_YES' },
  { flags: '--quiet, -q', description: 'Suppress non-essential logging' },
  { flags: '--verbose', description: 'Verbose/debug logging' },
  { flags: '--no-color', description: 'Disable ANSI color', env: 'NO_COLOR' },
  { flags: '--config <dir>', description: 'Use an alternate config directory', env: 'MAGNUS_CONFIG_DIR' },
  { flags: '--dry-run', description: 'Plan actions without executing' },
];

function exitEntry(name: ExitCodeName): { code: number; name: string; description: string } {
  return { code: ExitCode[name], name, description: ExitCodeDescriptions[name] };
}

/** Build the full machine-readable manifest from the command registry. */
export function buildManifest(commands: Command[], version: string): Manifest {
  return {
    schemaVersion: 1,
    tool: 'magnus',
    version,
    description: 'Universal yt-dlp media downloader + Apify social-capture pipeline.',
    jsonEnvelopeVersion: JSON_SCHEMA_VERSION,
    globalFlags: GLOBAL_FLAGS,
    exitCodes: (Object.keys(ExitCode) as ExitCodeName[]).map(exitEntry),
    commands: commands.map((c) => ({
      name: c.name,
      summary: c.summary,
      description: c.description,
      args: c.args.map((a) => ({
        name: a.name,
        description: a.description,
        required: a.required,
        variadic: Boolean(a.variadic),
      })),
      flags: c.flags,
      exitCodes: c.exitCodes.map(exitEntry),
      examples: c.examples ?? [],
    })),
  };
}
