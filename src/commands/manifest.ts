import { z } from 'zod';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';
import { buildManifest } from '../agent/manifest.js';
import { VERSION } from '../version.js';

async function runManifest(ctx: CommandContext): Promise<CommandResult> {
  // Lazy import to avoid a cycle (registry imports this command).
  const { COMMANDS } = await import('../registry.js');
  const manifest = buildManifest(COMMANDS, VERSION);
  // Always JSON — even without --json — since the manifest is a machine artifact.
  if (!ctx.mode.json) ctx.log.info('Tip: this is machine output; pipe through jq.');
  return { data: manifest, human: JSON.stringify(manifest, null, 2) };
}

export const manifestCommand: Command = {
  name: 'manifest',
  summary: 'Print the machine-readable command/flag/exit-code catalog',
  description: 'Enumerates every command, its args/flags, exit codes, and examples. Generated from the single command registry so it never drifts from the CLI.',
  args: [],
  flags: [],
  exitCodes: ['Success'],
  examples: ['magnus manifest --json', 'magnus manifest | jq .commands[].name'],
  inputSchema: z.object({}),
  run: runManifest,
};
