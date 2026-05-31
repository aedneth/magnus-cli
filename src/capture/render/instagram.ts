import type { CaptureNote } from './frontmatter.js';

/** Map an apify/instagram-*-scraper dataset item to a normalized CaptureNote. */
export function mapInstagramItem(item: Record<string, unknown>, collection: string): CaptureNote {
  const sc = (item.shortCode as string) || (item.id as string) || 'unknown';
  const author = (item.ownerUsername as string) || 'unknown';
  const transcript = ((item.transcript as string) || '').trim();
  return {
    source: 'instagram',
    url: (item.url as string) || '',
    id: sc,
    author,
    authorUrl: `https://www.instagram.com/${author}/`,
    collection,
    capturedAt: (item.timestamp as string) ?? null,
    language: 'unknown',
    durationSeconds: (item.videoDuration as number) ?? null,
    hashtags: (item.hashtags as string[]) ?? [],
    mentions: (item.mentions as string[]) ?? [],
    likes: (item.likesCount as number) ?? null,
    comments: (item.commentsCount as number) ?? null,
    views: (item.videoViewCount as number) ?? (item.videoPlayCount as number) ?? null,
    transcriptSource: transcript ? 'native' : 'unavailable',
    transcript,
    caption: ((item.caption as string) || '').trim(),
    mediaUrl: (item.videoUrl as string) ?? null,
    thumbnailUrl: (item.displayUrl as string) ?? null,
  };
}
