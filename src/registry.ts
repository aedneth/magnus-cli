import type { Command } from './agent/context.js';
import { downloadCommand, audioCommand } from './commands/download.js';
import { batchCommand } from './commands/batch.js';
import { captureCommand } from './commands/capture.js';
import { statsCommand } from './commands/stats.js';
import { configCommand } from './commands/config.js';
import { doctorCommand } from './commands/doctor.js';
import { manifestCommand } from './commands/manifest.js';
import { mcpCommand } from './commands/mcp.js';

/**
 * THE SINGLE SOURCE OF TRUTH.
 *
 * The Commander CLI, `magnus manifest`, and the MCP server are all generated
 * from this array. Add a command here and it appears in all three interfaces.
 */
export const COMMANDS: Command[] = [
  downloadCommand,
  audioCommand,
  batchCommand,
  captureCommand,
  statsCommand,
  configCommand,
  doctorCommand,
  manifestCommand,
  mcpCommand,
];

export function findCommand(name: string): Command | undefined {
  return COMMANDS.find((c) => c.name === name);
}
