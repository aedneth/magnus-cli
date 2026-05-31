import { describe, it, expect } from 'vitest';
import { openMemoryDb } from '../src/capture/db.js';
import {
  enqueueSimple,
  enqueueInstagram,
  pendingCount,
  markStatus,
  recoverRunning,
} from '../src/capture/queue.js';

describe('resume queue', () => {
  it('enqueues idempotently (INSERT OR IGNORE)', () => {
    const db = openMemoryDb();
    expect(enqueueSimple(db, 'tt_queue', ['u1', 'u2', 'u1'])).toBe(2);
    expect(enqueueSimple(db, 'tt_queue', ['u1'])).toBe(0);
    expect(pendingCount(db, 'tt_queue')).toBe(2);
  });

  it('recovers rows stuck in "running" back to "pending" after an abort', () => {
    const db = openMemoryDb();
    enqueueSimple(db, 'tt_queue', ['u1', 'u2']);
    markStatus(db, 'tt_queue', 'u1', 'running');
    expect(pendingCount(db, 'tt_queue')).toBe(1);
    const recovered = recoverRunning(db, 'tt_queue');
    expect(recovered).toBe(1);
    expect(pendingCount(db, 'tt_queue')).toBe(2);
  });

  it('classifies IG rows by kind', () => {
    const db = openMemoryDb();
    const n = enqueueInstagram(
      db,
      [
        { url: 'https://ig/reel/a/', kind: 'reel' },
        { url: 'https://ig/p/b/', kind: 'post' },
      ],
      'vibecoding',
    );
    expect(n).toBe(2);
    const reels = db.prepare("SELECT COUNT(*) AS c FROM ig_queue WHERE kind='reel'").get() as { c: number };
    expect(reels.c).toBe(1);
  });
});
