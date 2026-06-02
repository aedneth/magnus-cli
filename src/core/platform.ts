/**
 * URL → platform detection.
 *
 * CRITICAL ORDERING: `music.youtube.com` MUST be tested before `youtube.com`.
 * If reversed, YouTube Music links are misclassified as video downloads. This
 * is the single most important gotcha carried over from the original `yt()`
 * bash function, and is locked by tests in test/platform.test.ts.
 */

export type Platform =
  | 'youtube-music'
  | 'youtube'
  | 'tiktok'
  | 'instagram'
  | 'twitter'
  | 'other';

export type Mode = 'audio' | 'video';

export interface PlatformMatch {
  platform: Platform;
  /** Default download mode for this platform. */
  mode: Mode;
  /** Folder key in the output map. */
  folder: 'musicGeneral' | 'YouTube' | 'TikTok' | 'Instagram' | 'Twitter' | 'Other';
}

/**
 * Ordered detection table — evaluated top to bottom, first match wins.
 * The order here is load-bearing; do not sort or reorder.
 */
const RULES: ReadonlyArray<{ test: (host: string, url: string) => boolean } & PlatformMatch> = [
  {
    platform: 'youtube-music',
    mode: 'audio',
    folder: 'musicGeneral',
    test: (host) => host.includes('music.youtube.com'),
  },
  {
    platform: 'youtube',
    mode: 'video',
    folder: 'YouTube',
    test: (host) => host.includes('youtube.com') || host.includes('youtu.be'),
  },
  {
    platform: 'tiktok',
    mode: 'video',
    folder: 'TikTok',
    test: (host) => host.includes('tiktok.com'),
  },
  {
    platform: 'instagram',
    mode: 'video',
    folder: 'Instagram',
    test: (host) => host.includes('instagram.com'),
  },
  {
    platform: 'twitter',
    mode: 'video',
    folder: 'Twitter',
    test: (host) => host.includes('twitter.com') || host.includes('x.com'),
  },
];

const FALLBACK: PlatformMatch = { platform: 'other', mode: 'video', folder: 'Other' };

function hostOf(url: string): string {
  try {
    return new URL(url).host.toLowerCase();
  } catch {
    // Not a parseable URL — match against the raw lowercased string so that
    // bare host fragments still classify (mirrors the bash substring checks).
    return url.toLowerCase();
  }
}

export function detectPlatform(url: string): PlatformMatch {
  const host = hostOf(url);
  for (const rule of RULES) {
    if (rule.test(host, url)) {
      return { platform: rule.platform, mode: rule.mode, folder: rule.folder };
    }
  }
  return FALLBACK;
}
