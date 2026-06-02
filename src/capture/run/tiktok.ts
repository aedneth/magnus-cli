import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import type { CommandContext } from '../../agent/context.js';
import { ExitCode, MagnusError } from '../../agent/exit.js';
import { openDb, type DB } from '../db.js';
import { enqueueSimple, pendingCount, markStatus, recoverRunning } from '../queue.js';
import { parseTikTokJson, parseTikTokText } from '../sources.js';
import { makeClient, runActor, ACTORS } from '../apify.js';
import { budgetState, recordSpend } from '../ledger.js';
import { assertWithinBudget } from '../budget.js';
import { projectCost, assertCanaryAcceptable } from '../canary.js';
import { mapTikTokItem } from '../render/tiktok.js';
import { renderNote } from '../render/frontmatter.js';
import { deploy } from '../vault.js';
import { resolvePath } from '../../config/paths.js';
import { resolveVault, type CaptureSummary } from './shared.js';
import type { ApifyClient } from 'apify-client';

function pending(db: DB, limit: number): string[] {
  return (db.prepare(`SELECT url FROM tt_queue WHERE status='pending' LIMIT ?`).all(limit) as Array<{ url: string }>).map(
    (r) => r.url,
  );
}

async function processBatch(
  vault: string,
  db: DB,
  client: ApifyClient,
  urls: string[],
): Promise<{ processed: number; failed: number; spentUsd: number; collisions: number }> {
  const created = new Date().toISOString().slice(0, 10);
  for (const u of urls) markStatus(db, 'tt_queue', u, 'running');

  let spentUsd = 0;
  const notes: Array<{ filename: string; markdown: string }> = [];
  let processed = 0;
  let failed = 0;

  try {
    const run = await runActor(client, ACTORS.tiktok, { startUrls: urls }, urls.length);
    recordSpend(db, run.costUsd, ACTORS.tiktok, urls.length);
    spentUsd += run.costUsd;
    const byUrl = new Map<string, Record<string, unknown>>();
    for (const it of run.items) byUrl.set(String(it.url ?? ''), it);

    for (const u of urls) {
      const item = byUrl.get(u);
      if (!item) {
        markStatus(db, 'tt_queue', u, 'failed', 'no_dataset_item');
        failed++;
        continue;
      }
      notes.push(renderNote(mapTikTokItem(item), created));
      markStatus(db, 'tt_queue', u, 'done');
      processed++;
    }
  } catch (err) {
    for (const u of urls) markStatus(db, 'tt_queue', u, 'failed', (err as Error).message);
    failed += urls.length;
    if (err instanceof MagnusError && err.code === ExitCode.Budget) throw err;
  }

  // TikTok captures land in the inbox for process-inbox to classify.
  const dest = join(vault, '00-inbox');
  const failedDir = join(vault, '.magnus-failed', 'tiktok');
  const collisions = deploy(notes, dest, failedDir).collisions.length;
  return { processed, failed, spentUsd, collisions };
}

export async function runTikTok(ctx: CommandContext): Promise<CaptureSummary> {
  const vault = resolveVault(ctx);
  const inputArg = ctx.opts.input as string | undefined;
  if (!inputArg) {
    throw new MagnusError('--input is required (TikTok export JSON/TXT or URL list).', {
      code: ExitCode.Usage,
      errorCode: 'E_NO_INPUT',
    });
  }
  const inputPath = resolvePath(inputArg);
  if (!existsSync(inputPath)) {
    throw new MagnusError(`Input not found: ${inputPath}`, { code: ExitCode.Usage, errorCode: 'E_INPUT_MISSING' });
  }

  const raw = readFileSync(inputPath, 'utf8');
  // JSON export → favourite-video links; otherwise scrape URLs from the TXT/list.
  const urls = inputPath.endsWith('.json') ? parseTikTokJson(JSON.parse(raw)) : parseTikTokText(raw);

  const db = openDb();
  recoverRunning(db, 'tt_queue');
  const enqueued = enqueueSimple(db, 'tt_queue', urls);

  const total = pendingCount(db, 'tt_queue');
  if (total === 0) {
    return { platform: 'tiktok', enqueued, processed: 0, failed: 0, spentUsd: 0, collisions: 0 };
  }

  const { budgetAbortUsd: abortUsd, budgetHardCapUsd: hardCapUsd, canarySize, ttBatch } = ctx.config.capture;
  const rawCap = ctx.opts.budgetCap;
  const ceiling = rawCap !== undefined ? parseFloat(String(rawCap)) : hardCapUsd;
  const limitOpt = ctx.opts.limit !== undefined ? parseInt(String(ctx.opts.limit), 10) : undefined;
  const client = makeClient();

  let processed = 0;
  let failed = 0;
  let collisions = 0;
  let spentUsd = 0;
  let remaining = limitOpt;

  // Mandatory canary for TikTok (pricing not stably published). Always runs;
  // --yes only bypasses the abort on projection overage.
  const canarycap = Math.min(canarySize, remaining ?? canarySize);
  const sample = pending(db, canarycap);
  let ratePerUrl = 0;
  if (sample.length > 0) {
    const r = await processBatch(vault, db, client, sample);
    processed += r.processed;
    failed += r.failed;
    collisions += r.collisions;
    spentUsd += r.spentUsd;
    if (remaining !== undefined) remaining -= sample.length;
    const projection = projectCost(sample.length, r.spentUsd, total);
    ratePerUrl = sample.length > 0 ? r.spentUsd / sample.length : 0;
    ctx.log.info(
      `Canary: ${sample.length} URLs cost $${r.spentUsd.toFixed(4)} → projected $${projection.projectedCostUsd.toFixed(2)} for ${total}.`,
    );
    if (!ctx.mode.yes) assertCanaryAcceptable(projection, ceiling);
  }

  for (;;) {
    if (remaining !== undefined && remaining <= 0) break;
    const batchSize = Math.min(ttBatch, remaining ?? ttBatch);
    const projectedBatch = batchSize * ratePerUrl;
    assertWithinBudget(budgetState(db, abortUsd, hardCapUsd), projectedBatch);
    const batch = pending(db, batchSize);
    if (batch.length === 0) break;
    const r = await processBatch(vault, db, client, batch);
    processed += r.processed;
    failed += r.failed;
    collisions += r.collisions;
    spentUsd += r.spentUsd;
    if (remaining !== undefined) remaining -= batch.length;
    ctx.log.info(`TikTok: ${processed} processed, $${spentUsd.toFixed(2)} spent.`);
  }

  return { platform: 'tiktok', enqueued, processed, failed, spentUsd, collisions };
}
