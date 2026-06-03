/**
 * `magnus capture --watch` — real-time system-audio capture.
 *
 * You're already watching a saved Instagram reel or TikTok. Instead of scraping
 * it via Apify ($), this records the system-audio monitor with recmp3, lets
 * recmp3 transcribe it (Groq Whisper), and writes a CKIS Type-B note with
 * `transcript_source: recmp3-whisper`. $0 Apify — only recmp3's Groq credits.
 *
 * recmp3 is shelled out as an agent-native child: stdout is captured (its JSON
 * envelope), stderr is inherited (its live recording UI). The recording stops
 * on SIGINT — interactively we send that when the user presses ENTER; headless
 * we pass `--duration <sec>` so no TTY is required.
 *
 * See: 00-systems/workflows/recmp3-social-capture-pipeline.md
 */

import { execa } from 'execa';
import { createInterface } from 'node:readline/promises';
import type { CommandContext } from '../../agent/context.js';
import { ExitCode, MagnusError } from '../../agent/exit.js';
import { renderNote, type CaptureNote, type CaptureSource } from '../render/frontmatter.js';
import { deploy } from '../vault.js';
import { resolveVault } from './shared.js';
import type { CaptureSummary } from './shared.js';
import { join } from 'node:path';

/** recmp3 audio source as returned by `recmp3 sources --json`. */
export interface RecmpSource {
  id: string;
  label?: string;
  isDefault?: boolean;
}

/**
 * Pick the system-audio *monitor* source (what plays through the speakers),
 * never the microphone. Monitor source ids end in `.monitor` on PulseAudio.
 */
export function pickMonitorSource(sources: RecmpSource[]): string | null {
  const monitor = sources.find((s) => s.id.endsWith('.monitor'));
  if (monitor) return monitor.id;
  const byLabel = sources.find((s) => /monitor/i.test(s.label ?? ''));
  return byLabel?.id ?? null;
}

/** Only Instagram and TikTok make sense for watch capture (YouTube uses subs). */
const WATCH_PLATFORMS = new Set<CaptureSource>(['instagram', 'tiktok']);

/** Derive a stable note id from the post URL, per platform. */
export function deriveId(platform: CaptureSource, url: string): string {
  if (platform === 'instagram') {
    const m = url.match(/\/(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/);
    if (m) return m[1] as string;
  } else if (platform === 'tiktok') {
    const m = url.match(/\/video\/(\d+)/) ?? url.match(/\/photo\/(\d+)/);
    if (m) return m[1] as string;
  }
  // Fallback: a sortable timestamp id so the note still has a unique filename.
  return `watch-${new Date().toISOString().replace(/[:.]/g, '-')}`;
}

export interface WatchNoteInput {
  platform: CaptureSource;
  url: string;
  author: string;
  collection?: string | null;
  transcript: string;
  language?: string;
  durationSeconds?: number | null;
  createdDate: string;
}

/** Build the CKIS note for a watch capture. Pure — unit-tested without subprocess. */
export function buildWatchNote(input: WatchNoteInput): { filename: string; markdown: string } {
  const author = (input.author || 'unknown').replace(/^@/, '');
  const authorUrl =
    input.platform === 'instagram'
      ? `https://www.instagram.com/${author}/`
      : `https://www.tiktok.com/@${author}`;
  const transcript = input.transcript.trim();
  const note: CaptureNote = {
    source: input.platform,
    url: input.url,
    id: deriveId(input.platform, input.url),
    author,
    authorUrl,
    collection: input.collection ?? null,
    language: input.language ?? 'unknown',
    durationSeconds: input.durationSeconds ?? null,
    // recmp3 captures audio only — no scraped engagement metadata.
    likes: null,
    comments: null,
    views: null,
    transcriptSource: 'recmp3-whisper',
    transcript,
    caption: '',
  };
  return renderNote(note, input.createdDate);
}

/** Extract the transcript text from a recmp3 `record --transcribe --json` envelope. */
export function transcriptFromEnvelope(stdout: string): {
  text: string;
  language?: string;
  durationSec?: number;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout);
  } catch {
    throw new MagnusError('recmp3 did not emit a JSON envelope.', {
      code: ExitCode.Error,
      errorCode: 'E_RECMP3_PARSE',
      hint: 'Update recmp3, or run `recmp3 record --transcribe --json` directly to inspect output.',
    });
  }
  const data = (parsed as { data?: Record<string, unknown> }).data ?? {};
  const t = (data.transcription as Record<string, unknown> | undefined) ?? undefined;
  return {
    text: ((t?.text as string) ?? '').trim(),
    language: t?.language as string | undefined,
    durationSec: (t?.durationSec as number | undefined) ?? (data.durationSec as number | undefined),
  };
}

/** recmp3 binary — overridable via env so tests can point at a stub. */
function recmpBin(): string {
  return process.env.RECMP3_BIN || 'recmp3';
}

async function resolveMonitorSource(ctx: CommandContext): Promise<string> {
  const explicit =
    (ctx.opts.source as string | undefined) ??
    process.env.RECMP3_SOURCE ??
    ctx.config.capture.recmp3Source ??
    undefined;
  if (explicit) return explicit;

  // Auto-detect via `recmp3 sources --json`.
  const res = await execa(recmpBin(), ['sources', '--json'], { reject: false });
  if (res.exitCode !== 0) {
    throw new MagnusError('Could not list recmp3 audio sources.', {
      code: ExitCode.MissingDependency,
      errorCode: 'E_NO_RECMP3',
      hint: 'Install recmp3 and run `recmp3 sources`, or pass --source <monitor>.',
    });
  }
  let sources: RecmpSource[] = [];
  try {
    sources = ((JSON.parse(res.stdout) as { data?: { sources?: RecmpSource[] } }).data?.sources) ?? [];
  } catch {
    /* fall through to the empty-source error below */
  }
  const monitor = pickMonitorSource(sources);
  if (!monitor) {
    throw new MagnusError('No system-audio monitor source found.', {
      code: ExitCode.Config,
      errorCode: 'E_NO_MONITOR',
      hint: 'Pass --source <name>, set capture.recmp3Source, or export RECMP3_SOURCE. List with `recmp3 sources`.',
    });
  }
  return monitor;
}

/** Prompt on stderr (keeps stdout clean for the JSON envelope). Interactive only. */
async function prompt(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

export async function runWatch(ctx: CommandContext): Promise<CaptureSummary> {
  const platformArg = (ctx.args[0] ?? (ctx.opts.platform as string | undefined) ?? '').toLowerCase();
  const platform = (platformArg === 'ig' ? 'instagram' : platformArg === 'tt' ? 'tiktok' : platformArg) as CaptureSource;
  if (!WATCH_PLATFORMS.has(platform)) {
    throw new MagnusError(`--watch supports instagram or tiktok, not "${platformArg || '(none)'}".`, {
      code: ExitCode.Usage,
      errorCode: 'E_WATCH_PLATFORM',
      hint: 'Use: magnus capture instagram --watch   (or tiktok)',
    });
  }

  const vault = resolveVault(ctx);
  const inboxDir = join(vault, ctx.config.capture.inboxSubdir);

  const durationOpt =
    ctx.opts.duration !== undefined ? parseInt(String(ctx.opts.duration), 10) : undefined;
  const interactive = !ctx.mode.agent && !ctx.mode.yes;

  // Headless requires --duration (no ENTER to stop) and url/author up front.
  let url = ctx.opts.url as string | undefined;
  let author = ctx.opts.author as string | undefined;
  const collection = (ctx.opts.collection as string | undefined) ?? null;

  if (!interactive && durationOpt === undefined) {
    throw new MagnusError('Non-interactive watch needs --duration <sec>.', {
      code: ExitCode.Usage,
      errorCode: 'E_WATCH_NO_TTY',
      hint: 'Run in a terminal (press ENTER to stop), or pass --duration <sec> with --url and --author.',
    });
  }
  if (!interactive && (!url || !author)) {
    throw new MagnusError('Non-interactive watch needs --url and --author.', {
      code: ExitCode.Usage,
      errorCode: 'E_WATCH_NO_META',
      hint: 'Pass --url <post-url> --author <handle>.',
    });
  }

  const source = await resolveMonitorSource(ctx);

  // Build recmp3 invocation. stdout captured (its JSON), stderr inherited (UI).
  const args = ['record', '--transcribe', '--json', '-y'];
  if (durationOpt !== undefined) args.push('--duration', String(durationOpt));

  ctx.log.info(`Recording system audio via recmp3 (source: ${source})…`);
  if (interactive && durationOpt === undefined) {
    ctx.log.info('▶ Play the reel now. Press ENTER when it ends to stop & transcribe.');
  }

  const child = execa(recmpBin(), args, {
    env: { ...process.env, RECMP3_SOURCE: source },
    stdin: 'ignore',
    stderr: 'inherit',
    reject: false,
  });

  // Interactive stop: ENTER → SIGINT to recmp3.
  if (interactive && durationOpt === undefined) {
    const rl = createInterface({ input: process.stdin, output: process.stderr });
    await rl.question('');
    rl.close();
    child.kill('SIGINT');
  }

  const result = await child;
  if (result.exitCode !== 0) {
    throw new MagnusError(`recmp3 exited with code ${result.exitCode}.`, {
      code: ExitCode.Network,
      errorCode: 'E_RECMP3_FAILED',
      hint: 'Check recmp3 transcription provider config: `recmp3 doctor`.',
    });
  }

  const { text, language, durationSec } = transcriptFromEnvelope(result.stdout);

  // Collect URL + author interactively if not provided via flags.
  if (interactive) {
    if (!url) url = await prompt('Post URL: ');
    if (!author) author = await prompt('Author handle: ');
  }
  if (!url || !author) {
    throw new MagnusError('A post URL and author are required to file the note.', {
      code: ExitCode.Usage,
      errorCode: 'E_WATCH_NO_META',
    });
  }

  const createdDate = new Date().toISOString().slice(0, 10);
  const { filename, markdown } = buildWatchNote({
    platform,
    url,
    author,
    collection,
    transcript: text,
    language,
    durationSeconds: durationSec ?? null,
    createdDate,
  });

  const { deployed, collisions } = deploy([{ filename, markdown }], inboxDir, join(inboxDir, 'failed'));

  return {
    platform,
    enqueued: 0,
    processed: deployed,
    failed: 0,
    spentUsd: 0,
    collisions: collisions.length,
  };
}
