import { ApifyClient } from 'apify-client';
import { MagnusError, ExitCode } from '../agent/exit.js';

export const ACTORS = {
  igReel: 'apify/instagram-reel-scraper',
  igPost: 'apify/instagram-post-scraper',
  tiktok: 'scrape-creators/best-tiktok-transcripts-scraper',
} as const;

export interface ActorRunResult {
  status: string;
  datasetId: string;
  runId: string;
  costUsd: number;
  items: Array<Record<string, unknown>>;
}

export function requireToken(): string {
  const token = process.env.APIFY_TOKEN;
  if (!token) {
    throw new MagnusError('APIFY_TOKEN is not set.', {
      code: ExitCode.Config,
      errorCode: 'E_NO_APIFY_TOKEN',
      hint: 'Set it with: magnus config set-secret APIFY_TOKEN <token>',
    });
  }
  return token;
}

export function makeClient(token = requireToken()): ApifyClient {
  return new ApifyClient({ token });
}

/**
 * Run an actor synchronously with a hard `max_items` cap (never charged beyond
 * the batch size) and collect dataset items. The cost is read back from run
 * stats for the spend ledger.
 */
export async function runActor(
  client: ApifyClient,
  actorId: string,
  input: Record<string, unknown>,
  maxItems: number,
): Promise<ActorRunResult> {
  const run = await client.actor(actorId).call(input, {
    memory: 1024,
    maxItems,
  });
  if (!run || run.status !== 'SUCCEEDED') {
    throw new MagnusError(`Apify run failed (${run?.status ?? 'no run'}) for ${actorId}`, {
      code: ExitCode.Network,
      errorCode: 'E_APIFY_RUN',
    });
  }
  const { items } = await client.dataset(run.defaultDatasetId).listItems();
  const stats = (run as unknown as { usageTotalUsd?: number; stats?: { costInUsd?: number } });
  const costUsd = stats.usageTotalUsd ?? stats.stats?.costInUsd;
  if (costUsd === undefined) {
    // Apify renamed or removed the cost fields. Recording $0 means the budget
    // guard will not fire — investigate and update the field names above.
    process.stderr.write(
      `[magnus] warn: Apify cost fields absent on run ${run.id}; recording $0. Budget guard may not trip.\n`,
    );
  }
  return {
    status: run.status,
    datasetId: run.defaultDatasetId,
    runId: run.id,
    costUsd: costUsd ?? 0,
    items: items as Array<Record<string, unknown>>,
  };
}
