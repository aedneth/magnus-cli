import { describe, it, expect } from 'vitest';
import {
  classifyInstagram,
  parseInstagramList,
  parseTikTokJson,
  parseTakeoutCsv,
} from '../src/capture/sources.js';

describe('source parsers', () => {
  it('routes IG /reel/ and /tv/ to reel, /p/ to post', () => {
    expect(classifyInstagram('https://instagram.com/reel/x/')?.kind).toBe('reel');
    expect(classifyInstagram('https://instagram.com/tv/x/')?.kind).toBe('reel');
    expect(classifyInstagram('https://instagram.com/p/x/')?.kind).toBe('post');
    expect(classifyInstagram('https://instagram.com/u/')).toBeNull();
  });

  it('parses an IG collection list ignoring comments/blanks', () => {
    const list = parseInstagramList('# c\nhttps://instagram.com/reel/a/\n\nhttps://instagram.com/p/b/\n');
    expect(list).toHaveLength(2);
  });

  it('extracts TikTok favourite links from the JSON export', () => {
    const json = {
      Activity: { 'Favorite Videos': { FavoriteVideoList: [{ Link: 'https://www.tiktok.com/@u/video/1' }] } },
    };
    expect(parseTikTokJson(json)).toEqual(['https://www.tiktok.com/@u/video/1']);
  });

  it('builds watch URLs from a Takeout playlist CSV (skips the metadata block)', () => {
    const csv = 'meta1\nmeta2\nmeta3\nVideo ID,Playlist video creation timestamp\ndQw4w9WgXcQ,2024-03-15T00:00:00\n';
    expect(parseTakeoutCsv(csv)).toEqual(['https://www.youtube.com/watch?v=dQw4w9WgXcQ']);
  });
});
