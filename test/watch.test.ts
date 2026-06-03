import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mkdtempSync, writeFileSync, chmodSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { parse } from 'yaml';
import {
  pickMonitorSource,
  deriveId,
  buildWatchNote,
  transcriptFromEnvelope,
} from '../src/capture/run/watch.js';

describe('pickMonitorSource', () => {
  it('prefers the .monitor source over mic/default', () => {
    const id = pickMonitorSource([
      { id: 'default', isDefault: true },
      { id: 'alsa_output.pci.stereo-fallback.monitor', label: 'system audio monitor' },
      { id: 'alsa_input.pci.stereo-fallback' },
    ]);
    expect(id).toBe('alsa_output.pci.stereo-fallback.monitor');
  });

  it('falls back to a label match when no id ends in .monitor', () => {
    expect(pickMonitorSource([{ id: 'x', label: 'Stereo Monitor of Built-in Audio' }])).toBe('x');
  });

  it('returns null when nothing looks like a monitor', () => {
    expect(pickMonitorSource([{ id: 'default' }, { id: 'mic' }])).toBeNull();
  });
});

describe('deriveId', () => {
  it('extracts an Instagram shortcode from reel/p/tv URLs', () => {
    expect(deriveId('instagram', 'https://www.instagram.com/reel/Cabc_123/')).toBe('Cabc_123');
    expect(deriveId('instagram', 'https://www.instagram.com/p/XYZ-9/')).toBe('XYZ-9');
  });

  it('extracts a TikTok video id', () => {
    expect(deriveId('tiktok', 'https://www.tiktok.com/@user/video/7412345678901234567')).toBe(
      '7412345678901234567',
    );
  });

  it('falls back to a timestamp id when the URL has no recognizable id', () => {
    expect(deriveId('instagram', 'https://example.com/whatever')).toMatch(/^watch-/);
  });
});

describe('transcriptFromEnvelope', () => {
  it('reads transcript text + language + duration from a recmp3 record envelope', () => {
    const env = JSON.stringify({
      ok: true,
      command: 'record',
      data: { durationSec: 30, transcription: { text: ' hi there ', language: 'en', durationSec: 28 } },
    });
    expect(transcriptFromEnvelope(env)).toEqual({ text: 'hi there', language: 'en', durationSec: 28 });
  });

  it('throws E_RECMP3_PARSE on non-JSON output', () => {
    expect(() => transcriptFromEnvelope('not json')).toThrow(/JSON envelope/);
  });

  it('tolerates a missing transcription block', () => {
    expect(transcriptFromEnvelope('{"data":{}}')).toEqual({
      text: '',
      language: undefined,
      durationSec: undefined,
    });
  });
});

describe('buildWatchNote', () => {
  it('produces a recmp3-whisper Type-B note for instagram', () => {
    const { filename, markdown } = buildWatchNote({
      platform: 'instagram',
      url: 'https://www.instagram.com/reel/ABC123/',
      author: '@cooluser',
      collection: 'vibecoding',
      transcript: 'This is the spoken transcript.',
      language: 'en',
      durationSeconds: 41,
      createdDate: '2026-06-03',
    });
    const fm = parse(markdown.split('---')[1] as string) as Record<string, unknown>;
    expect(fm.type).toBe('resource');
    expect(fm.subtype).toBe('social-capture');
    expect(fm.source).toBe('instagram');
    expect(fm.transcript_source).toBe('recmp3-whisper');
    expect(fm.shortcode).toBe('ABC123');
    expect(fm.author).toBe('cooluser'); // @ stripped
    expect(fm.author_url).toBe('https://www.instagram.com/cooluser/');
    expect(markdown).toContain('This is the spoken transcript.');
    expect(filename).toBe('cooluser-ABC123.md');
  });

  it('builds a tiktok author_url and video_id note', () => {
    const { markdown } = buildWatchNote({
      platform: 'tiktok',
      url: 'https://www.tiktok.com/@dude/video/7412345678901234567',
      author: 'dude',
      transcript: 'tok transcript',
      createdDate: '2026-06-03',
    });
    const fm = parse(markdown.split('---')[1] as string) as Record<string, unknown>;
    expect(fm.source).toBe('tiktok');
    expect(fm.video_id).toBe('7412345678901234567');
    expect(fm.author_url).toBe('https://www.tiktok.com/@dude');
  });
});

// ── Headless integration: stub recmp3, run the built CLI end-to-end ──────────
// Uses a shebang stub script; skipped on Windows where that isn't executable.
const CLI = join(dirname(fileURLToPath(import.meta.url)), '..', 'dist', 'cli.js');

describe.skipIf(process.platform === 'win32')('capture --watch (built CLI, stubbed recmp3)', () => {
  it('records via recmp3 stub and files one note into the vault inbox', () => {
    const work = mkdtempSync(join(tmpdir(), 'magnus-watch-'));
    const vault = join(work, 'vault');
    const stub = join(work, 'recmp3-stub.mjs');

    // Minimal recmp3 that emits a record envelope on stdout regardless of args.
    writeFileSync(
      stub,
      `#!/usr/bin/env node
process.stdout.write(JSON.stringify({
  ok: true, command: 'record', schemaVersion: 1,
  data: { audioPath: '/tmp/x.wav', durationSec: 12,
    transcription: { text: 'Stubbed whisper transcript.', provider: 'groq', model: 'whisper', language: 'en', durationSec: 12, latencyMs: 5, segments: [] } }
}) + '\\n');
`,
      'utf8',
    );
    chmodSync(stub, 0o755);

    const cfg = mkdtempSync(join(tmpdir(), 'magnus-cfg-'));
    const out = execFileSync(
      'node',
      [
        CLI, 'capture', 'tiktok', '--watch',
        '--url', 'https://www.tiktok.com/@stubuser/video/7400000000000000000',
        '--author', 'stubuser',
        '--collection', 'vibecoding',
        '--source', 'fake.monitor',
        '--duration', '1',
        '--vault', vault,
        '--json',
        '--config', cfg,
      ],
      { input: '', encoding: 'utf8', env: { ...process.env, RECMP3_BIN: stub, NO_COLOR: '1' } },
    );

    const envelope = JSON.parse(out) as { ok: boolean; data: { processed: number } };
    expect(envelope.ok).toBe(true);
    expect(envelope.data.processed).toBe(1);

    const inbox = join(vault, '00-inbox');
    expect(existsSync(inbox)).toBe(true);
    const notes = readdirSync(inbox).filter((f) => f.endsWith('.md'));
    expect(notes).toHaveLength(1);
    const md = readFileSync(join(inbox, notes[0] as string), 'utf8');
    expect(md).toContain('transcript_source: recmp3-whisper');
    expect(md).toContain('Stubbed whisper transcript.');
    // yaml quotes the 19-digit id to keep it a string (not a lossy float).
    expect(md).toMatch(/video_id: "?7400000000000000000"?/);
  });
});
