import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { execa } from 'execa';
import type { CommandContext } from '../../agent/context.js';
import { ExitCode, MagnusError } from '../../agent/exit.js';
import { openDb } from '../db.js';
import { enqueueSimple, pendingCount, markStatus, recoverRunning, pendingUrls } from '../queue.js';
import { parseTakeoutCsv } from '../sources.js';
import { vttToText } from '../vtt.js';
import { mapYouTubeInfo } from '../render/youtube.js';
import { renderNote, type TranscriptSource } from '../render/frontmatter.js';
import { deploy } from '../vault.js';
import { dataDir, resolvePath } from '../../config/paths.js';
import { resolveVault, type CaptureSummary } from './shared.js';

const VIDEO_ID_RE = /[?&]v=([A-Za-z0-9_-]{11})/;

function videoIdOf(url: string): string {
  return url.match(VIDEO_ID_RE)?.[1] ?? url;
}

/** The verified 2026 yt-dlp auto-subs flag set (master plan §A.4), transcripts only. */
function ytdlpSubsArgs(batchFile: string, outDir: string): string[] {
  return [
    '--skip-download',
    '--write-auto-subs',
    '--write-subs',
    '--sub-langs',
    'en.*,es.*,en-orig,es-orig',
    '--sub-format',
    'vtt/best',
    '--convert-subs',
    'vtt',
    '--write-info-json',
    '--extractor-args',
    'youtube:player_client=mweb,tv_simply',
    '--sleep-interval',
    '1',
    '--max-sleep-interval',
    '5',
    '--retries',
    '3',
    '--ignore-errors',
    '--no-overwrites',
    '--restrict-filenames',
    '-o',
    join(outDir, '%(id)s.%(ext)s'),
    '--batch-file',
    batchFile,
  ];
}

function pickSub(subsDir: string, vid: string): { text: string; source: TranscriptSource } {
  const candidates: Array<[string, TranscriptSource]> = [
    [`${vid}.es.vtt`, 'native'],
    [`${vid}.en.vtt`, 'native'],
    [`${vid}.es-419.vtt`, 'native'],
    [`${vid}.en-US.vtt`, 'native'],
    [`${vid}.es-orig.vtt`, 'auto-subs'],
    [`${vid}.en-orig.vtt`, 'auto-subs'],
  ];
  for (const [name, source] of candidates) {
    const p = join(subsDir, name);
    if (existsSync(p)) return { text: vttToText(readFileSync(p, 'utf8')), source };
  }
  const fallback = readdirSync(subsDir).find((f) => f.startsWith(vid) && f.endsWith('.vtt'));
  if (fallback) return { text: vttToText(readFileSync(join(subsDir, fallback), 'utf8')), source: 'auto-subs' };
  return { text: '', source: 'unavailable' };
}

export async function runYouTube(ctx: CommandContext): Promise<CaptureSummary> {
  const vault = resolveVault(ctx);
  const inputArg = ctx.opts.input as string | undefined;
  if (!inputArg) {
    throw new MagnusError('--input is required (Takeout CSV/dir or URL list).', {
      code: ExitCode.Usage,
      errorCode: 'E_NO_INPUT',
    });
  }
  const inputPath = resolvePath(inputArg);
  if (!existsSync(inputPath)) {
    throw new MagnusError(`Input not found: ${inputPath}`, { code: ExitCode.Usage, errorCode: 'E_INPUT_MISSING' });
  }

  const raw = readFileSync(inputPath, 'utf8');
  const urls = inputPath.endsWith('.csv')
    ? parseTakeoutCsv(raw)
    : raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#'));

  const db = openDb();
  recoverRunning(db, 'yt_queue');
  // Populate video_id alongside the url.
  const enqueued = enqueueSimple(db, 'yt_queue', urls);
  for (const u of urls) {
    db.prepare(`UPDATE yt_queue SET video_id=? WHERE url=? AND video_id IS NULL`).run(videoIdOf(u), u);
  }

  const total = pendingCount(db, 'yt_queue');
  if (total === 0) {
    return { platform: 'youtube', enqueued, processed: 0, failed: 0, spentUsd: 0, collisions: 0 };
  }

  const work = join(dataDir(), 'youtube');
  const subsDir = join(work, 'subs');
  mkdirSync(subsDir, { recursive: true });

  if (ctx.mode.dryRun) {
    return { platform: 'youtube', enqueued, processed: 0, failed: 0, spentUsd: 0, collisions: 0 };
  }

  const limitOpt = ctx.opts.limit !== undefined ? parseInt(String(ctx.opts.limit), 10) : undefined;

  // Write the pending batch file and run yt-dlp (subs + info.json only, $0).
  const batchUrls = pendingUrls(db, 'yt_queue', limitOpt);
  const batchFile = join(work, 'batch.txt');
  mkdirSync(work, { recursive: true });
  writeFileSync(batchFile, batchUrls.join('\n'), 'utf8');

  try {
    await execa(ctx.config.ytdlp.binPath, ytdlpSubsArgs(batchFile, subsDir), {
      stdout: 'inherit',
      stderr: 'inherit',
      reject: false,
    });
  } catch (err) {
    const e = err as NodeJS.ErrnoException;
    if (e.code === 'ENOENT') {
      throw new MagnusError('yt-dlp not found.', {
        code: ExitCode.MissingDependency,
        errorCode: 'E_NO_YTDLP',
        hint: 'Install yt-dlp; capture YouTube needs it on PATH.',
      });
    }
    throw new MagnusError(`yt-dlp failed to start: ${(err as Error).message}`, {
      code: ExitCode.Network,
      errorCode: 'E_YTDLP_ERROR',
    });
  }

  // Render each video from its info.json + best transcript.
  const created = new Date().toISOString().slice(0, 10);
  const notes: Array<{ filename: string; markdown: string }> = [];
  let processed = 0;
  let failed = 0;

  for (const u of batchUrls) {
    const vid = videoIdOf(u);
    const infoPath = join(subsDir, `${vid}.info.json`);
    if (!existsSync(infoPath)) {
      markStatus(db, 'yt_queue', u, 'failed', 'no_info');
      failed++;
      continue;
    }
    const info = JSON.parse(readFileSync(infoPath, 'utf8')) as Record<string, unknown>;
    const { text, source } = pickSub(subsDir, vid);
    notes.push(renderNote(mapYouTubeInfo(info, u, vid, text, source), created));
    db.prepare(`UPDATE yt_queue SET status='done', transcript_source=?, completed_at=CURRENT_TIMESTAMP WHERE url=?`).run(
      source,
      u,
    );
    processed++;
  }

  const dest = join(vault, '00-inbox');
  const failedDir = join(vault, '.magnus-failed', 'youtube');
  const collisions = deploy(notes, dest, failedDir).collisions.length;

  return { platform: 'youtube', enqueued, processed, failed, spentUsd: 0, collisions };
}
