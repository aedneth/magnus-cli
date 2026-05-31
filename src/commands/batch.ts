import { z } from 'zod';
import { readFileSync } from 'node:fs';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';
import { planDownload, runDownload } from '../core/ytdlp.js';
import { MagnusError, ExitCode } from '../agent/exit.js';

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString('utf8');
}

function parseUrlList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

async function runBatch(ctx: CommandContext): Promise<CommandResult> {
  const fileArg = ctx.args[0];
  if (!fileArg) {
    throw new MagnusError('Missing <file> argument (use - for stdin).', {
      code: ExitCode.Usage,
      errorCode: 'E_NO_FILE',
      hint: 'Usage: magnus batch <file|->',
    });
  }

  const text = fileArg === '-' ? await readStdin() : readFileSync(fileArg, 'utf8');
  const urls = parseUrlList(text);
  if (urls.length === 0) {
    return { data: { total: 0, succeeded: 0, failed: 0, items: [] }, human: 'No URLs to download.', exitCode: ExitCode.Empty };
  }

  const items: Array<{ url: string; platform: string; mode: string; status: string }> = [];
  let failed = 0;

  for (const url of urls) {
    const plan = planDownload(url, ctx.config);
    if (ctx.mode.dryRun) {
      items.push({ url, platform: plan.platform, mode: plan.mode, status: 'dry-run' });
      continue;
    }
    ctx.log.info(`(${items.length + 1}/${urls.length}) ${plan.platform} ${url}`);
    try {
      await runDownload(plan, { quiet: ctx.mode.quiet });
      items.push({ url, platform: plan.platform, mode: plan.mode, status: 'ok' });
    } catch (err) {
      failed++;
      items.push({ url, platform: plan.platform, mode: plan.mode, status: 'failed' });
      ctx.log.warn(`failed: ${url} — ${(err as Error).message}`);
    }
  }

  const succeeded = items.filter((i) => i.status === 'ok' || i.status === 'dry-run').length;
  const exitCode = failed === 0 ? ExitCode.Success : succeeded === 0 ? ExitCode.Network : ExitCode.Partial;
  return {
    data: { total: urls.length, succeeded, failed, items },
    human: `Batch complete: ${succeeded} ok, ${failed} failed of ${urls.length}.`,
    exitCode,
  };
}

export const batchCommand: Command = {
  name: 'batch',
  summary: 'Download every URL in a file (or stdin with -)',
  description: 'Reads one URL per line. `#` comments are ignored. Pass - to read URLs from stdin for piping.',
  args: [{ name: 'file', description: 'Path to URL list, or - for stdin', required: true }],
  flags: [],
  exitCodes: ['Success', 'Usage', 'Network', 'Partial', 'Empty', 'Error'],
  examples: ['magnus batch urls.txt', 'cat urls.txt | magnus batch - --json'],
  inputSchema: z.object({ file: z.string().describe('URL list path or -') }),
  run: runBatch,
};
