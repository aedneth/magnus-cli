import type { CaptureNote } from './frontmatter.js';
import { vttToText } from '../vtt.js';

/** Map a scrape-creators/best-tiktok-transcripts-scraper item to a CaptureNote. */
export function mapTikTokItem(item: Record<string, unknown>): CaptureNote {
  const vid = (item.video_id as string) || (item.id as string) || 'unknown';
  const authorObj = (item.author as Record<string, unknown>) ?? {};
  const author = (authorObj.username as string) || 'unknown';

  let transcript = ((item.transcript_text as string) || '').trim();
  if (!transcript && typeof item.transcript === 'string') {
    transcript = vttToText(item.transcript);
  }

  return {
    source: 'tiktok',
    url: (item.url as string) || '',
    id: vid,
    author,
    authorUrl: `https://www.tiktok.com/@${author}`,
    collection: null,
    capturedAt: (item.timestamp as string) ?? null,
    language: 'unknown',
    durationSeconds: (item.duration as number) ?? null,
    hashtags: [],
    mentions: [],
    likes: (item.like_count as number) ?? null,
    comments: (item.comment_count as number) ?? null,
    views: (item.play_count as number) ?? null,
    shares: (item.share_count as number) ?? undefined,
    transcriptSource: transcript ? 'native' : 'unavailable',
    transcript,
    caption: ((item.caption as string) || (item.desc as string) || '').trim(),
    mediaUrl: (item.video_url as string) ?? null,
    thumbnailUrl: (item.thumbnail_url as string) ?? null,
  };
}
