import { MagnusError, ExitCode } from '../agent/exit.js';

/**
 * 20-URL canary projection. Before any bulk Apify run we sample a small batch,
 * observe its real cost, and extrapolate to the full set. If the projection
 * exceeds the allowed ceiling, abort (exit 6) and ask the user.
 */
export interface CanaryResult {
  sampleSize: number;
  sampleCostUsd: number;
  fullSetSize: number;
  projectedCostUsd: number;
}

export function projectCost(
  sampleSize: number,
  sampleCostUsd: number,
  fullSetSize: number,
): CanaryResult {
  const perUrl = sampleSize > 0 ? sampleCostUsd / sampleSize : 0;
  return {
    sampleSize,
    sampleCostUsd,
    fullSetSize,
    projectedCostUsd: Number((perUrl * fullSetSize).toFixed(4)),
  };
}

/** Throw if the projected full-set cost exceeds `ceilingUsd`. */
export function assertCanaryAcceptable(result: CanaryResult, ceilingUsd: number): void {
  if (result.projectedCostUsd > ceilingUsd) {
    throw new MagnusError(
      `Canary projects $${result.projectedCostUsd.toFixed(2)} for ${result.fullSetSize} URLs ` +
        `(sample of ${result.sampleSize} cost $${result.sampleCostUsd.toFixed(4)}), over the $${ceilingUsd.toFixed(2)} ceiling.`,
      {
        code: ExitCode.Budget,
        errorCode: 'E_CANARY_OVER',
        hint: 'Re-run with --yes to accept, lower the set size, or switch actors.',
      },
    );
  }
}
