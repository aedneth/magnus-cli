import { describe, it, expect } from 'vitest';
import { projectCost, assertCanaryAcceptable } from '../src/capture/canary.js';
import { MagnusError, ExitCode } from '../src/agent/exit.js';

describe('canary projection', () => {
  it('extrapolates sample cost to the full set', () => {
    const r = projectCost(20, 0.046, 2000); // $0.0023/url → $4.60
    expect(r.projectedCostUsd).toBeCloseTo(4.6, 2);
  });

  it('passes when projection is within the ceiling', () => {
    const r = projectCost(20, 0.046, 2000);
    expect(() => assertCanaryAcceptable(r, 10)).not.toThrow();
  });

  it('aborts (exit 6) when projection exceeds the ceiling', () => {
    const r = projectCost(20, 0.2, 1700); // $0.01/url → $17
    try {
      assertCanaryAcceptable(r, 10);
      throw new Error('should have thrown');
    } catch (e) {
      expect((e as MagnusError).code).toBe(ExitCode.Budget);
    }
  });
});
