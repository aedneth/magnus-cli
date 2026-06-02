import type { CaptureNote, TranscriptSource } from './frontmatter.js';

/** Map a yt-dlp `info.json` + resolved transcript to a CaptureNote. */
export function mapYouTubeInfo(
  info: Record<string, unknown>,
  url: string,
  videoId: string,
  transcript: string,
  transcriptSource: TranscriptSource,
): CaptureNote {
  const author = (info.uploader as string) || (info.channel as string) || 'unknown';
  const uploadDate = info.upload_date as string | undefined; // YYYYMMDD
  const captured = uploadDate
    ? `${uploadDate.slice(0, 4)}-${uploadDate.slice(4, 6)}-${uploadDate.slice(6, 8)}`
    : null;

  return {
    source: 'youtube',
    url,
    id: videoId,
    author,
    authorUrl: (info.channel_url as string) ?? null,
    collection: null,
    capturedAt: captured,
    language: (info.language as string) || 'unknown',
    durationSeconds: (info.duration as number) ?? null,
    hashtags: (info.tags as string[]) ?? [],
    mentions: [],
    likes: (info.like_count as number) ?? null,
    comments: (info.comment_count as number) ?? null,
    views: (info.view_count as number) ?? null,
    transcriptSource,
    transcript,
    caption: ((info.description as string) || '').trim().slice(0, 2000),
    mediaUrl: null, // never store the expiring asset
    thumbnailUrl: (info.thumbnail as string) ?? null,
  };
}
