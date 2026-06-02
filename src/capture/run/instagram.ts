import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import type { CommandContext } from '../../agent/context.js';
import { ExitCode, MagnusError } from '../../agent/exit.js';
import { openDb, type DB } from '../db.js';
import { enqueueInstagram, pendingCount, markStatus, recoverRunning } from '../queue.js';
import { parseInstagramList } from '../sources.js';
import { makeClient, runActor, ACTORS } from '../apify.js';
import { budgetState, recordSpend } from '../ledger.js';
import { assertWithinBudget } from '../budget.js';
import { projectCost, assertCanaryAcceptable } from '../canary.js';
import { mapInstagramItem } from '../render/instagram.js';
import { renderNote } from '../render/frontmatter.js';
import { deploy } from '../vault.js';
import { resolvePath } from '../../config/paths.js';
import { resolveVault, getOrCreate, type CaptureSummary } from './shared.js';
import type { ApifyClient } from 'apify-client';

interface IgRow {
  url: string;
  collection: string;
  kind: 'reel' | 'post';
}

function sampleRows(db: DB, limit: number): IgRow[] {
  return db
    .prepare(`SELECT url, collection, kind FROM ig_queue WHERE status='pending' LIMIT ?`)
    .all(limit) as IgRow[];
}

function igSpend(db: DB): number {
  const row = db
    .prepare(`SELECT COALESCE(SUM(usd),0) AS t FROM spend_ledger WHERE actor LIKE 'apify/instagram%'`)
    .get() as { t: number };
  return row.t;
}

/** Run one batch: group by collection+kind, call the actor, render, deploy. */
async function processBatch(
  vault: string,
  db: DB,
  client: ApifyClient,
  rows: IgRow[],
): Promise<{ processed: number; failed: number; spentUsd: number; collisions: number }> {
  const created = new Date().toISOString().slice(0, 10);
  const groups = new Map<string, IgRow[]>();
  for (const r of rows) getOrCreate(groups, `${r.collection}::${r.kind}`, () => []).push(r);

  const notesByCollection = new Map<string, Array<{ filename: string; markdown: string }>>();
  let processed = 0;
  let failed = 0;
  let spentUsd = 0;

  for (const [key, groupRows] of groups) {
    const [collection, kind] = key.split('::') as [string, 'reel' | 'post'];
    const actor = kind === 'reel' ? ACTORS.igReel : ACTORS.igPost;
    const urls = groupRows.map((r) => r.url);
    for (const u of urls) markStatus(db, 'ig_queue', u, 'running');

    try {
      const run = await runActor(
        client,
        actor,
        { directUrls: urls, resultsLimit: urls.length, addParentData: false },
        urls.length,
      );
      recordSpend(db, run.costUsd, actor, urls.length);
      spentUsd += run.costUsd;

      const byUrl = new Map<string, Record<string, unknown>>();
      const byShortCode = new Map<string, Record<string, unknown>>();
      for (const it of run.items) {
        byUrl.set(String(it.url ?? '').replace(/\/?$/, '/'), it);
        const sc = String(it.shortCode ?? it.id ?? '');
        if (sc) byShortCode.set(sc, it);
      }

      const scFromUrl = (u: string) => u.match(/\/(p|reel|tv)\/([A-Za-z0-9_-]+)/)?.[2] ?? null;

      for (const u of urls) {
        const sc = scFromUrl(u);
        const item = byUrl.get(u.replace(/\/?$/, '/')) ?? (sc ? byShortCode.get(sc) : undefined);
        if (!item) {
          markStatus(db, 'ig_queue', u, 'failed', 'no_dataset_item');
          failed++;
          continue;
        }
        const rendered = renderNote(mapInstagramItem(item, collection), created);
        getOrCreate(notesByCollection, collection, () => []).push(rendered);
        markStatus(db, 'ig_queue', u, 'done');
        processed++;
      }
    } catch (err) {
      for (const u of urls) markStatus(db, 'ig_queue', u, 'failed', (err as Error).message);
      failed += urls.length;
      if (err instanceof MagnusError && err.code === ExitCode.Budget) throw err;
    }
  }

  // Atomic deploy per collection (never overwrite; collisions parked).
  let collisions = 0;
  for (const [collection, files] of notesByCollection) {
    const dest = join(vault, '04-resources/social-captures/instagram-captures/saved-posts', collection);
    const failedDir = join(vault, '.magnus-failed', 'instagram');
    collisions += deploy(files, dest, failedDir).collisions.length;
  }

  return { processed, failed, spentUsd, collisions };
}

export async function runInstagram(ctx: CommandContext): Promise<CaptureSummary> {
  const vault = resolveVault(ctx);
  const inputArg = ctx.opts.input as string | undefined;
  if (!inputArg) {
    throw new MagnusError('--input is required (directory of <collection>.txt files).', {
      code: ExitCode.Usage,
      errorCode: 'E_NO_INPUT',
    });
  }
  const inputDir = resolvePath(inputArg);
  if (!existsSync(inputDir)) {
    throw new MagnusError(`Input directory not found: ${inputDir}`, {
      code: ExitCode.Usage,
      errorCode: 'E_INPUT_MISSING',
    });
  }

  const db = openDb();
  recoverRunning(db, 'ig_queue');

  let enqueued = 0;
  for (const f of readdirSync(inputDir).filter((x) => x.endsWith('.txt'))) {
    const collection = basename(f, '.txt');
    enqueued += enqueueInstagram(db, parseInstagramList(readFileSync(join(inputDir, f), 'utf8')), collection);
  }

  const pending = pendingCount(db, 'ig_queue');
  if (pending === 0) {
    return { platform: 'instagram', enqueued, processed: 0, failed: 0, spentUsd: 0, collisions: 0 };
  }

  const { budgetAbortUsd: abortUsd, budgetHardCapUsd: hardCapUsd, canarySize, igBatch } = ctx.config.capture;
  const rawCap = ctx.opts.budgetCap;
  const ceiling = rawCap !== undefined ? parseFloat(String(rawCap)) : hardCapUsd;
  const limitOpt = ctx.opts.limit !== undefined ? parseInt(String(ctx.opts.limit), 10) : undefined;
  const client = makeClient();

  let processed = 0;
  let failed = 0;
  let collisions = 0;
  let remaining = limitOpt;

  // Canary ALWAYS runs first; --yes only bypasses the abort on projection overage.
  const canarycap = Math.min(canarySize, remaining ?? canarySize);
  const sample = sampleRows(db, canarycap);
  let ratePerUrl = 0;
  if (sample.length > 0) {
    const r = await processBatch(vault, db, client, sample);
    processed += r.processed;
    failed += r.failed;
    collisions += r.collisions;
    if (remaining !== undefined) remaining -= sample.length;
    const projection = projectCost(sample.length, r.spentUsd, pending);
    ratePerUrl = sample.length > 0 ? r.spentUsd / sample.length : 0;
    ctx.log.info(
      `Canary: ${sample.length} URLs cost $${r.spentUsd.toFixed(4)} → projected $${projection.projectedCostUsd.toFixed(2)} for ${pending}.`,
    );
    if (!ctx.mode.yes) assertCanaryAcceptable(projection, ceiling);
  }

  for (;;) {
    if (remaining !== undefined && remaining <= 0) break;
    const batchSize = Math.min(igBatch, remaining ?? igBatch);
    const projectedBatch = batchSize * ratePerUrl;
    assertWithinBudget(budgetState(db, abortUsd, hardCapUsd), projectedBatch);
    const rows = sampleRows(db, batchSize);
    if (rows.length === 0) break;
    const r = await processBatch(vault, db, client, rows);
    processed += r.processed;
    failed += r.failed;
    collisions += r.collisions;
    if (remaining !== undefined) remaining -= rows.length;
    ctx.log.info(`Instagram: ${processed} processed, $${igSpend(db).toFixed(2)} spent.`);
  }

  return { platform: 'instagram', enqueued, processed, failed, spentUsd: igSpend(db), collisions };
}
