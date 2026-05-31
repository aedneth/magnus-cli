import { z } from 'zod';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';
import { planDownload, runDownload, type DownloadOptions } from '../core/ytdlp.js';
import { MagnusError, ExitCode } from '../agent/exit.js';
import { openDb } from '../capture/db.js';

function requireUrl(ctx: CommandContext): string {
  const url = ctx.args[0];
  if (!url) {
    throw new MagnusError('Missing <url> argument.', {
      code: ExitCode.Usage,
      errorCode: 'E_NO_URL',
      hint: 'Usage: magnus <url>   (quote URLs containing &)',
    });
  }
  return url;
}

async function doDownload(ctx: CommandContext, opts: DownloadOptions): Promise<CommandResult> {
  const url = requireUrl(ctx);
  const plan = planDownload(url, ctx.config, opts);

  if (ctx.mode.dryRun) {
    ctx.log.info(`[dry-run] ${plan.bin} ${plan.args.join(' ')}`);
    return {
      data: { dryRun: true, ...plan },
      human: `Would run: ${plan.bin} ${plan.args.join(' ')}`,
    };
  }

  ctx.log.info(`Downloading (${plan.mode}) from ${plan.platform}…`);
  let status = 'ok';
  try {
    await runDownload(plan, { quiet: ctx.mode.quiet });
  } catch (err) {
    status = 'failed';
    recordHistory(ctx, plan.url, plan.platform, plan.mode, status);
    throw err;
  }
  recordHistory(ctx, plan.url, plan.platform, plan.mode, status);
  return {
    data: { url: plan.url, platform: plan.platform, mode: plan.mode, status, output: plan.outputTemplate },
    human: `Done — ${plan.platform} (${plan.mode}).`,
  };
}

function recordHistory(
  ctx: CommandContext,
  url: string,
  platform: string,
  mode: string,
  status: string,
): void {
  try {
    const db = openDb();
    db.prepare(
      `INSERT INTO download_history(url, platform, mode, status) VALUES (?, ?, ?, ?)`,
    ).run(url, platform, mode, status);
  } catch {
    // History is best-effort; never fail a download because logging failed.
    void ctx;
  }
}

export const downloadCommand: Command = {
  name: 'download',
  summary: 'Download media from a URL, auto-detecting platform and audio/video mode',
  description:
    'Default command. Detects the platform from the URL (music.youtube.com before youtube.com) and routes the file to the configured output folder with the right yt-dlp flags.',
  args: [{ name: 'url', description: 'Media URL', required: true }],
  flags: [
    { flags: '--output <dir>', description: 'Override the output directory' },
    { flags: '--format <selector>', description: 'Override the yt-dlp -f format selector (video only)' },
  ],
  exitCodes: ['Success', 'Usage', 'MissingDependency', 'Network', 'Error'],
  examples: ['magnus "https://www.youtube.com/watch?v=…"', 'magnus "https://music.youtube.com/watch?v=…"'],
  inputSchema: z.object({
    url: z.string().describe('Media URL'),
    output: z.string().optional(),
    format: z.string().optional(),
  }),
  run: (ctx) =>
    doDownload(ctx, {
      outputDir: ctx.opts.output as string | undefined,
      format: ctx.opts.format as string | undefined,
    }),
};

export const audioCommand: Command = {
  name: 'audio',
  summary: 'Force MP3 audio extraction from a URL',
  description: 'Extracts audio as MP3 with embedded metadata + thumbnail. Use --soundtrack for the Soundtracks folder (the old `yts`).',
  args: [{ name: 'url', description: 'Media URL', required: true }],
  flags: [{ flags: '--soundtrack', description: 'Route to ~/Music/YT Music/Soundtracks' }],
  exitCodes: ['Success', 'Usage', 'MissingDependency', 'Network', 'Error'],
  examples: ['magnus audio "https://music.youtube.com/watch?v=…"', 'magnus audio "https://…" --soundtrack'],
  inputSchema: z.object({
    url: z.string().describe('Media URL'),
    soundtrack: z.boolean().optional(),
  }),
  run: (ctx) => doDownload(ctx, { forceMode: 'audio', soundtrack: Boolean(ctx.opts.soundtrack) }),
};
