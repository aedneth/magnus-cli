import type { DB } from './db.js';
import type { IgUrl } from './sources.js';

export type QueueStatus = 'pending' | 'running' | 'done' | 'failed';
export type QueueTable = 'ig_queue' | 'tt_queue' | 'yt_queue';

/** Per-platform resume queue. Survives mid-run aborts; pending rows resume. */

export function enqueueInstagram(db: DB, items: IgUrl[], collection: string): number {
  const stmt = db.prepare(
    `INSERT OR IGNORE INTO ig_queue(url, collection, kind) VALUES (?, ?, ?)`,
  );
  const tx = db.transaction((rows: IgUrl[]) => {
    let n = 0;
    for (const r of rows) n += stmt.run(r.url, collection, r.kind).changes;
    return n;
  });
  return tx(items);
}

export function enqueueSimple(db: DB, table: 'tt_queue' | 'yt_queue', urls: string[]): number {
  const stmt = db.prepare(`INSERT OR IGNORE INTO ${table}(url) VALUES (?)`);
  const tx = db.transaction((rows: string[]) => {
    let n = 0;
    for (const u of rows) n += stmt.run(u).changes;
    return n;
  });
  return tx(urls);
}

export function pendingCount(db: DB, table: QueueTable): number {
  const row = db.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE status='pending'`).get() as {
    c: number;
  };
  return row.c;
}

export function pendingUrls(db: DB, table: QueueTable, limit?: number): string[] {
  if (limit !== undefined) {
    return (
      db
        .prepare(`SELECT url FROM ${table} WHERE status='pending' LIMIT ?`)
        .all(limit) as Array<{ url: string }>
    ).map((r) => r.url);
  }
  return (
    db.prepare(`SELECT url FROM ${table} WHERE status='pending'`).all() as Array<{ url: string }>
  ).map((r) => r.url);
}

export function markStatus(
  db: DB,
  table: QueueTable,
  url: string,
  status: QueueStatus,
  error?: string,
): void {
  const completed = status === 'done' ? `, completed_at=CURRENT_TIMESTAMP` : '';
  db.prepare(
    `UPDATE ${table} SET status=?, last_error=?, attempts=attempts+? ${completed} WHERE url=?`,
  ).run(status, error ?? null, status === 'running' ? 1 : 0, url);
}

/**
 * Recovery: any row left in 'running' from a killed process is reset to
 * 'pending' so the next run picks it back up. Call at queue startup.
 */
export function recoverRunning(db: DB, table: QueueTable): number {
  return db.prepare(`UPDATE ${table} SET status='pending' WHERE status='running'`).run().changes;
}
