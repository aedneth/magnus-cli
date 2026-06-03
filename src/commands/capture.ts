import { z } from 'zod';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';
import { MagnusError, ExitCode } from '../agent/exit.js';
import { runInstagram } from '../capture/run/instagram.js';
import { runTikTok } from '../capture/run/tiktok.js';
import { runYouTube } from '../capture/run/youtube.js';
import { runWatch } from '../capture/run/watch.js';
import type { CaptureSummary } from '../capture/run/shared.js';

const ALIASES: Record<string, 'instagram' | 'tiktok' | 'youtube'> = {
  instagram: 'instagram',
  ig: 'instagram',
  tiktok: 'tiktok',
  tt: 'tiktok',
  youtube: 'youtube',
  yt: 'youtube',
};

async function runCapture(ctx: CommandContext): Promise<CommandResult> {
  // Watch mode: real-time system-audio capture (recmp3), not bulk scraping.
  if (ctx.opts.watch) {
    const summary = await runWatch(ctx);
    const exitCode = summary.processed === 0 ? ExitCode.Empty : ExitCode.Success;
    return {
      data: summary,
      human:
        summary.processed > 0
          ? `${summary.platform}: filed 1 watch note${summary.collisions ? ' (collision parked)' : ''}.`
          : `${summary.platform}: nothing filed.`,
      exitCode,
    };
  }

  const platformArg = ctx.args[0];
  const platform = platformArg ? ALIASES[platformArg.toLowerCase()] : undefined;
  if (!platform) {
    throw new MagnusError(`Unknown or missing capture platform "${platformArg ?? ''}".`, {
      code: ExitCode.Usage,
      errorCode: 'E_CAPTURE_PLATFORM',
      hint: 'Use: magnus capture <instagram|tiktok|youtube> --input <path>',
    });
  }

  let summary: CaptureSummary;
  if (platform === 'instagram') summary = await runInstagram(ctx);
  else if (platform === 'tiktok') summary = await runTikTok(ctx);
  else summary = await runYouTube(ctx);

  const exitCode =
    summary.processed === 0 && summary.enqueued === 0
      ? ExitCode.Empty
      : summary.failed > 0
        ? ExitCode.Partial
        : ExitCode.Success;

  return {
    data: summary,
    human: `${summary.platform}: ${summary.processed} notes, ${summary.failed} failed, $${summary.spentUsd.toFixed(2)} spent${
      summary.collisions ? `, ${summary.collisions} collisions parked` : ''
    }.`,
    exitCode,
  };
}

export const captureCommand: Command = {
  name: 'capture',
  summary: 'Bulk-ingest saved social posts into CKIS markdown (canary + budget gated)',
  description:
    'Ingests saved Instagram (Apify), TikTok (Apify), or YouTube (local yt-dlp) posts into the CKIS vault as Type-B notes. Runs a 20-URL canary before bulk, enforces the $40 abort / $50 hard cap, resumes via SQLite queues, and never downloads the expiring MP4. Pass --yes to skip the canary prompt.\n\n--watch records the system-audio monitor with recmp3 while you play a reel, transcribes it (Groq Whisper, $0 Apify), and files one note with transcript_source: recmp3-whisper. Interactive: press ENTER to stop. Headless: pass --duration <sec> with --url and --author.',
  args: [{ name: 'platform', description: 'instagram | tiktok | youtube', required: true }],
  flags: [
    { flags: '--input <path>', description: 'Input file/dir (collection .txt dir, export JSON/TXT, or Takeout CSV)' },
    { flags: '--vault <path>', description: 'CKIS vault root (overrides config/CKIS_VAULT)', env: 'CKIS_VAULT' },
    { flags: '--budget-cap <usd>', description: 'Override the per-run canary ceiling' },
    { flags: '--limit <n>', description: 'Cap how many URLs to process' },
    { flags: '--watch', description: 'Real-time system-audio capture via recmp3 (instagram|tiktok)' },
    { flags: '--url <url>', description: 'Post URL for the watch note (else prompted)' },
    { flags: '--author <handle>', description: 'Author handle for the watch note (else prompted)' },
    { flags: '--collection <name>', description: 'CKIS collection tag for the watch note' },
    { flags: '--source <name>', description: 'recmp3 monitor source (else auto-detect)', env: 'RECMP3_SOURCE' },
    { flags: '--duration <sec>', description: 'Fixed recording length for headless watch (no ENTER)' },
  ],
  exitCodes: ['Success', 'Usage', 'Config', 'Budget', 'Network', 'Partial', 'Empty', 'MissingDependency', 'Error'],
  examples: [
    'magnus capture instagram --input ./ig_saved/',
    'magnus capture tiktok --input user_data.json --json',
    'magnus capture youtube --input takeout.csv --yes',
    'magnus capture instagram --watch',
    'magnus capture tiktok --watch --url https://www.tiktok.com/@user/video/123 --author user --duration 45',
  ],
  inputSchema: z.object({
    platform: z.enum(['instagram', 'tiktok', 'youtube', 'ig', 'tt', 'yt']),
    input: z.string().optional(),
    vault: z.string().optional(),
    budgetCap: z.number().optional(),
    limit: z.number().optional(),
    watch: z.boolean().optional(),
    url: z.string().optional(),
    author: z.string().optional(),
    collection: z.string().optional(),
    source: z.string().optional(),
    duration: z.number().optional(),
  }),
  run: runCapture,
};
