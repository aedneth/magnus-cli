import { describe, it, expect } from 'vitest';
import { buildAudioArgs, buildVideoArgs } from '../src/core/flags.js';
import { defaultConfig } from '../src/config/schema.js';

const cfg = defaultConfig();
const URL = 'https://example.com/x';
const OUT = '/tmp/out.%(ext)s';

describe('flag builders', () => {
  it('audio args match the yts/yt -x flag set', () => {
    expect(buildAudioArgs(URL, OUT, cfg)).toEqual([
      '-x',
      '--audio-format',
      'mp3',
      '--embed-metadata',
      '--embed-thumbnail',
      '--restrict-filenames',
      '--no-playlist',
      '-o',
      OUT,
      URL,
    ]);
  });

  it('video args match the yt -f "bv*+ba/b" flag set', () => {
    expect(buildVideoArgs(URL, OUT, cfg)).toEqual([
      '-f',
      'bv*+ba/b',
      '--restrict-filenames',
      '--no-playlist',
      '-o',
      OUT,
      URL,
    ]);
  });

  it('respects config toggles', () => {
    const c = defaultConfig();
    c.ytdlp.restrictFilenames = false;
    c.ytdlp.noPlaylist = false;
    expect(buildVideoArgs(URL, OUT, c)).toEqual(['-f', 'bv*+ba/b', '-o', OUT, URL]);
  });
});
