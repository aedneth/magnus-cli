import { describe, it, expect } from 'vitest';
import { detectPlatform } from '../src/core/platform.js';

describe('detectPlatform', () => {
  // The load-bearing invariant: music.youtube.com must win over youtube.com.
  it('classifies music.youtube.com as audio BEFORE youtube.com', () => {
    const m = detectPlatform('https://music.youtube.com/watch?v=abc');
    expect(m.platform).toBe('youtube-music');
    expect(m.mode).toBe('audio');
    expect(m.folder).toBe('musicGeneral');
  });

  it.each([
    ['https://www.youtube.com/watch?v=abc', 'youtube', 'video', 'YouTube'],
    ['https://youtu.be/abc', 'youtube', 'video', 'YouTube'],
    ['https://www.tiktok.com/@u/video/123', 'tiktok', 'video', 'TikTok'],
    ['https://vm.tiktok.com/ZABC/', 'tiktok', 'video', 'TikTok'],
    ['https://www.instagram.com/reel/xyz/', 'instagram', 'video', 'Instagram'],
    ['https://twitter.com/u/status/1', 'twitter', 'video', 'Twitter'],
    ['https://x.com/u/status/1', 'twitter', 'video', 'Twitter'],
    ['https://soundcloud.com/u/track', 'other', 'video', 'Other'],
  ])('%s → %s', (url, platform, mode, folder) => {
    const m = detectPlatform(url);
    expect(m.platform).toBe(platform);
    expect(m.mode).toBe(mode);
    expect(m.folder).toBe(folder);
  });

  it('falls back to "other" for unparseable input', () => {
    expect(detectPlatform('not a url').platform).toBe('other');
  });
});
