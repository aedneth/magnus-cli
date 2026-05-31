import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { ZodRawShape } from 'zod';
import type { Command } from './context.js';
import type { RuntimeMode } from './mode.js';
import { Logger } from '../util/logger.js';
import { loadConfig } from '../config/store.js';
import { VERSION } from '../version.js';
import { MagnusError } from './exit.js';

/**
 * Build an MCP server that exposes every registry command as a tool. Tool input
 * schemas are the same zod schemas the CLI uses, so the two interfaces cannot
 * drift. Tools always run in agent mode (non-interactive, --yes).
 */
export function buildMcpServer(commands: Command[]): McpServer {
  const server = new McpServer({ name: 'magnus', version: VERSION });

  const mode: RuntimeMode = {
    agent: true,
    json: true,
    yes: true,
    quiet: true,
    verbose: false,
    color: false,
    dryRun: false,
  };

  for (const command of commands) {
    if (command.name === 'mcp') continue; // don't expose the server itself
    const shape =
      '_def' in command.inputSchema && 'shape' in (command.inputSchema as { shape?: unknown })
        ? ((command.inputSchema as unknown as { shape: ZodRawShape }).shape)
        : ({} as ZodRawShape);

    server.tool(command.name, command.summary, shape, async (input: Record<string, unknown>) => {
      const ctx = {
        mode,
        log: new Logger(mode),
        config: loadConfig(),
        args: command.args.map((a) => String(input[a.name] ?? '')).filter(Boolean),
        opts: input,
      };
      try {
        const result = await command.run(ctx);
        return { content: [{ type: 'text' as const, text: JSON.stringify(result.data, null, 2) }] };
      } catch (err) {
        const e = err instanceof MagnusError ? err : new MagnusError(String(err));
        return {
          isError: true,
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ code: e.errorCode, message: e.message, hint: e.hint }, null, 2),
            },
          ],
        };
      }
    });
  }

  return server;
}

export async function startMcpServer(commands: Command[]): Promise<void> {
  const server = buildMcpServer(commands);
  await server.connect(new StdioServerTransport());
}
