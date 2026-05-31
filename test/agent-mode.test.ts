import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { envelopeSchema } from '../src/agent/json.js';

const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'cli.js');

/** Run the built CLI with stdin closed (simulating a non-TTY agent context). */
function run(args: string[]): { stdout: string; code: number } {
  const cfg = mkdtempSync(join(tmpdir(), 'magnus-'));
  try {
    const stdout = execFileSync('node', [CLI, ...args, '--config', cfg], {
      input: '',
      encoding: 'utf8',
      env: { ...process.env, MAGNUS_DATA_DIR: cfg, NO_COLOR: '1' },
    });
    return { stdout, code: 0 };
  } catch (e) {
    const err = e as { stdout?: string; status?: number };
    return { stdout: err.stdout ?? '', code: err.status ?? 1 };
  }
}

describe('agent-mode contract (built CLI)', () => {
  // Commands that are safe to invoke with no network/binaries and a clean exit.
  it.each([
    ['manifest', ['manifest', '--json']],
    ['config-list', ['config', 'list', '--json']],
    ['download-dry-run', ['https://www.youtube.com/watch?v=X', '--dry-run', '--json', '--yes']],
    ['batch-empty', ['batch', '-', '--json']],
  ])('%s emits a valid JSON envelope and never hangs', (_name, args) => {
    const { stdout } = run(args);
    const line = stdout.trim().split('\n').pop()!;
    const parsed = JSON.parse(line);
    expect(() => envelopeSchema.parse(parsed)).not.toThrow();
  });

  it('missing url returns the deterministic Usage exit code (2)', () => {
    const { code, stdout } = run(['download', '--json']);
    expect(code).toBe(2);
    expect(JSON.parse(stdout.trim()).error.code).toBe('E_NO_URL');
  });
});
