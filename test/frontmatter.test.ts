import { describe, it, expect } from 'vitest';
import { parse } from 'yaml';
import { renderNote, type CaptureNote } from '../src/capture/render/frontmatter.js';

const note: CaptureNote = {
  source: 'instagram',
  url: 'https://www.instagram.com/reel/ABC/',
  id: 'ABC',
  author: 'someuser',
  collection: 'vibecoding',
  capturedAt: '2024-11-18T19:42:03Z',
  durationSeconds: 47,
  hashtags: ['vibecoding'],
  likes: 1234,
  comments: 56,
  views: 12000,
  transcriptSource: 'native',
  transcript: 'a transcript',
  caption: 'a caption',
  mediaUrl: 'https://cdn.example/expiring.mp4',
  thumbnailUrl: 'https://cdn.example/t.jpg',
};

describe('renderNote (Type-B)', () => {
  it('produces valid frontmatter with the required Type-B fields', () => {
    const { filename, markdown } = renderNote(note, '2026-05-31');
    expect(filename).toBe('someuser-ABC.md');
    const fm = parse(markdown.split('---')[1]!);
    expect(fm.type).toBe('resource');
    expect(fm.subtype).toBe('social-capture');
    expect(fm.processing).toBe('index-only');
    expect(fm.source).toBe('instagram');
    expect(fm.shortcode).toBe('ABC');
    expect(fm.collection).toBe('vibecoding');
    expect(fm.transcript_source).toBe('native');
    expect(fm.tags).toEqual(['social-capture', 'instagram', 'vibecoding']);
  });

  it('keeps media_url as reference metadata (never downloaded)', () => {
    const { markdown } = renderNote(note, '2026-05-31');
    const fm = parse(markdown.split('---')[1]!);
    expect(fm.media_url).toBe('https://cdn.example/expiring.mp4');
  });

  it('marks unavailable transcripts and renders a placeholder body', () => {
    const { markdown } = renderNote(
      { ...note, transcript: '', transcriptSource: 'unavailable' },
      '2026-05-31',
    );
    expect(markdown).toContain('_No transcript available._');
  });
});
