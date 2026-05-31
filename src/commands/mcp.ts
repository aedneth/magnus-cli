import { z } from 'zod';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';

async function runMcp(ctx: CommandContext): Promise<CommandResult> {
  const { COMMANDS } = await import('../registry.js');
  const { startMcpServer } = await import('../agent/mcp-server.js');
  ctx.log.info('magnus MCP server listening on stdio…');
  await startMcpServer(COMMANDS);
  // startMcpServer resolves when the transport closes.
  return { data: { stopped: true }, human: 'MCP server stopped.' };
}

export const mcpCommand: Command = {
  name: 'mcp',
  summary: 'Run a stdio MCP server exposing every command as a tool',
  description: 'Starts a Model Context Protocol server over stdio. Each magnus command becomes an MCP tool with a JSON input schema derived from the same registry. Point an agent MCP client at this process.',
  args: [],
  flags: [],
  exitCodes: ['Success', 'Error'],
  examples: ['magnus mcp'],
  inputSchema: z.object({}),
  run: runMcp,
};
