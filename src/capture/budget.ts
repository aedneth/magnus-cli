import { MagnusError, ExitCode } from '../agent/exit.js';

/**
 * Spend guard for Apify capture runs. Enforces the two hard thresholds from the
 * master plan: abort when cumulative spend would reach the ABORT cap (default
 * $40), and never let it exceed the HARD cap (default $50).
 */
export interface BudgetState {
  spentUsd: number;
  abortUsd: number;
  hardCapUsd: number;
}

/** True if we are already at/over the abort threshold and must stop. */
export function shouldAbort(state: BudgetState): boolean {
  return state.spentUsd >= state.abortUsd;
}

/**
 * Throw (exit code 6) if cumulative spend has reached the abort cap, or if the
 * projected next charge would breach the hard cap. Call before every run.
 */
export function assertWithinBudget(state: BudgetState, projectedNextUsd = 0): void {
  if (state.spentUsd >= state.abortUsd) {
    throw new MagnusError(
      `Spend abort: $${state.spentUsd.toFixed(2)} reached the $${state.abortUsd.toFixed(2)} abort cap.`,
      { code: ExitCode.Budget, errorCode: 'E_BUDGET_ABORT', hint: 'Raise capture.budgetAbortUsd or review spend.' },
    );
  }
  if (state.spentUsd + projectedNextUsd > state.hardCapUsd) {
    throw new MagnusError(
      `Projected spend $${(state.spentUsd + projectedNextUsd).toFixed(2)} would exceed the $${state.hardCapUsd.toFixed(2)} hard cap.`,
      { code: ExitCode.Budget, errorCode: 'E_BUDGET_CAP', hint: 'Reduce batch size or raise capture.budgetHardCapUsd.' },
    );
  }
}
