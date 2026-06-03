import { stringify } from 'yaml';

export type TranscriptSource = 'native' | 'auto-subs' | 'recmp3-whisper' | 'unavailable';
export type CaptureSource = 'instagram' | 'tiktok' | 'youtube';

/**
 * Normalized capture record — the common shape produced by each platform mapper
 * and consumed by the renderer. `mediaUrl` is reference-only metadata; the
 * pipeline NEVER downloads the expiring MP4.
 */
export interface CaptureNote {
  source: CaptureSource;
  url: string;
  id: string; // shortcode (IG) or video_id (TT/YT)
  author: string;
  authorUrl?: string;
  collection?: string | null;
  capturedAt?: string | null; // original post timestamp
  language?: string;
  durationSeconds?: number | null;
  hashtags?: string[];
  mentions?: string[];
  likes?: number | null;
  comments?: number | null;
  views?: number | null;
  shares?: number | null;
  transcriptSource: TranscriptSource;
  transcript: string;
  caption: string;
  mediaUrl?: string | null; // 3-day expiring; metadata only, never downloaded
  thumbnailUrl?: string | null;
}

function titleFromCaption(author: string, caption: string, id: string): string {
  const first = caption.replace(/\s+/g, ' ').trim().slice(0, 80);
  return `${author} — ${first || id}`;
}

/** Render a CKIS Type-B social-capture markdown note (frontmatter + body). */
export function renderNote(note: CaptureNote, createdDate: string): { filename: string; markdown: string } {
  const idKey = note.source === 'instagram' ? { shortcode: note.id } : { video_id: note.id };

  const frontmatter: Record<string, unknown> = {
    type: 'resource',
    subtype: 'social-capture',
    source: note.source,
    processing: 'index-only',
    created: createdDate,
    captured: note.capturedAt ?? null,
    url: note.url,
    ...idKey,
    author: note.author,
    author_url: note.authorUrl ?? null,
    collection: note.collection ?? null,
    language: note.language ?? 'unknown',
    duration_seconds: note.durationSeconds ?? null,
    hashtags: note.hashtags ?? [],
    mentions: note.mentions ?? [],
    likes: note.likes ?? null,
    comments: note.comments ?? null,
    views: note.views ?? null,
    ...(note.shares !== undefined ? { shares: note.shares } : {}),
    transcript_source: note.transcriptSource,
    media_url: note.mediaUrl ?? null, // reference only — NOT downloaded
    thumbnail_url: note.thumbnailUrl ?? null,
    tags: ['social-capture', note.source, ...(note.collection ? [note.collection] : [])],
  };

  const title = titleFromCaption(note.author, note.caption, note.id);
  const body =
    `# ${title}\n\n` +
    `> **Caption / Description**\n> ${note.caption || '_No caption._'}\n\n` +
    `## Transcript\n${note.transcript || '_No transcript available._'}\n\n` +
    `## Notes\n<!-- Key insights. Populate during process-inbox. -->\n\n` +
    `## Implementations\n<!-- Actionable steps. Leave empty at ingest. -->\n\n` +
    `## Project Ideas\n<!-- "Build this" ideas. Leave empty at ingest. -->\n`;

  const slug = (note.author || 'unknown').toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 40);
  const prefix = note.source === 'instagram' ? note.author : `${note.source}-${slug}`;
  const filename = `${prefix}-${note.id}.md`;

  const markdown = `---\n${stringify(frontmatter)}---\n\n${body}`;
  return { filename, markdown };
}
