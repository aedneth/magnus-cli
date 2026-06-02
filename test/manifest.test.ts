import { describe, it, expect } from 'vitest';
import { COMMANDS } from '../src/registry.js';
import { buildManifest } from '../src/agent/manifest.js';
import { envelopeSchema } from '../src/agent/json.js';
import { makeEnvelope } from '../src/agent/json.js';

describe('manifest + json contract', () => {
  it('enumerates every command with stable fields', () => {
    const m = buildManifest(COMMANDS, '0.1.0');
    const names = m.commands.map((c) => c.name).sort();
    expect(names).toContain('download');
    expect(names).toContain('capture');
    expect(names).toContain('mcp');
    // Every command advertises at least the success exit code.
    for (const c of m.commands) {
      expect(c.exitCodes.some((e) => e.code === 0)).toBe(true);
    }
  });

  it('exposes the documented exit codes including budget=6', () => {
    const m = buildManifest(COMMANDS, '0.1.0');
    const budget = m.exitCodes.find((e) => e.name === 'Budget');
    expect(budget?.code).toBe(6);
  });

  it('the json envelope validates against its own schema', () => {
    const env = makeEnvelope({
      command: 'download',
      ok: true,
      data: { x: 1 },
      error: null,
      magnusVersion: '0.1.0',
      durationMs: 5,
    });
    expect(() => envelopeSchema.parse(env)).not.toThrow();
  });
});
