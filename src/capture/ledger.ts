import type { DB } from './db.js';
import type { BudgetState } from './budget.js';

/** Record a charge and return the new cumulative total. */
export function recordSpend(db: DB, usd: number, actor: string, items: number): number {
  db.prepare(`INSERT INTO spend_ledger(usd, actor, items) VALUES (?, ?, ?)`).run(usd, actor, items);
  return totalSpend(db);
}

export function totalSpend(db: DB): number {
  const row = db.prepare(`SELECT COALESCE(SUM(usd), 0) AS t FROM spend_ledger`).get() as {
    t: number;
  };
  return row.t;
}

export function budgetState(db: DB, abortUsd: number, hardCapUsd: number): BudgetState {
  return { spentUsd: totalSpend(db), abortUsd, hardCapUsd };
}
