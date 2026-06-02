import { z } from 'zod';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';
import { openDb } from '../capture/db.js';

interface PlatformStat {
  platform: string;
  count: number;
}

async function runStats(ctx: CommandContext): Promise<CommandResult> {
  const db = openDb();
  const platformFilter = ctx.opts.platform as string | undefined;
  const since = ctx.opts.since as string | undefined;

  const where: string[] = ["status='ok'"];
  const params: unknown[] = [];
  if (platformFilter) {
    where.push('platform=?');
    params.push(platformFilter);
  }
  if (since) {
    where.push('ts>=?');
    params.push(since);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const rows = db
    .prepare(`SELECT platform, COUNT(*) AS count FROM download_history ${clause} GROUP BY platform ORDER BY count DESC`)
    .all(...params) as PlatformStat[];
  const total = rows.reduce((a, r) => a + r.count, 0);

  for (const r of rows) ctx.log.info(`${r.platform.padEnd(16)} ${r.count}`);

  return {
    data: { total, byPlatform: rows },
    human: `${total} downloads across ${rows.length} platforms.`,
  };
}

export const statsCommand: Command = {
  name: 'stats',
  summary: 'Show download history by platform',
  args: [],
  flags: [
    { flags: '--platform <name>', description: 'Filter to one platform' },
    { flags: '--since <iso-date>', description: 'Only count downloads on/after this timestamp' },
  ],
  exitCodes: ['Success', 'Error'],
  examples: ['magnus stats', 'magnus stats --platform youtube --json'],
  inputSchema: z.object({ platform: z.string().optional(), since: z.string().optional() }),
  run: runStats,
};
