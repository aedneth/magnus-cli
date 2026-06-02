import { describe, it, expect } from 'vitest';
import { assertWithinBudget, shouldAbort, type BudgetState } from '../src/capture/budget.js';
import { MagnusError, ExitCode } from '../src/agent/exit.js';

const state = (spent: number): BudgetState => ({ spentUsd: spent, abortUsd: 40, hardCapUsd: 50 });

describe('budget caps', () => {
  it('does not abort below $40', () => {
    expect(shouldAbort(state(39.99))).toBe(false);
    expect(() => assertWithinBudget(state(39.99), 1)).not.toThrow();
  });

  it('aborts at exactly $40 with exit code 6', () => {
    expect(shouldAbort(state(40))).toBe(true);
    try {
      assertWithinBudget(state(40));
      throw new Error('should have thrown');
    } catch (e) {
      expect(e).toBeInstanceOf(MagnusError);
      expect((e as MagnusError).code).toBe(ExitCode.Budget);
    }
  });

  it('rejects a projected charge that would exceed the $50 hard cap', () => {
    expect(() => assertWithinBudget(state(39), 12)).toThrow(MagnusError); // 39 + 12 = 51 > 50
  });

  it('allows a projected charge that lands exactly on the hard cap', () => {
    expect(() => assertWithinBudget(state(39), 11)).not.toThrow(); // 50, not over
  });
});
