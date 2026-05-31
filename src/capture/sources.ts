/**
 * Source-list parsers. Convert the raw exports the user gathers (per the master
 * plan §A.6–A.8) into clean URL lists for the capture queues.
 */

export type IgKind = 'reel' | 'post';

export interface IgUrl {
  url: string;
  kind: IgKind;
}

/** Classify an Instagram URL: /reel/ and /tv/ → reel scraper; /p/ → post scraper. */
export function classifyInstagram(url: string): IgUrl | null {
  if (/\/(reel|tv)\//.test(url)) return { url, kind: 'reel' };
  if (/\/p\//.test(url)) return { url, kind: 'post' };
  return null;
}

/** Parse a per-collection `<slug>.txt` (one URL per line, `#` comments). */
export function parseInstagramList(text: string): IgUrl[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map(classifyInstagram)
    .filter((x): x is IgUrl => x !== null);
}

/** Extract TikTok favourite-video links from the official JSON export. */
export function parseTikTokJson(json: unknown): string[] {
  const root = json as {
    Activity?: { ['Favorite Videos']?: { FavoriteVideoList?: Array<{ Link?: string }> } };
  };
  const list = root?.Activity?.['Favorite Videos']?.FavoriteVideoList ?? [];
  return uniq(list.map((e) => e.Link).filter((x): x is string => Boolean(x)));
}

/** Fallback: scrape TikTok video URLs from the TXT export. */
export function parseTikTokText(text: string): string[] {
  const re = /https:\/\/www\.tiktok\.com\/@[^/]+\/video\/\d+/g;
  return uniq(text.match(re) ?? []);
}

/** Build watch URLs from a Google Takeout playlist CSV (`Video ID` column). */
export function parseTakeoutCsv(csv: string): string[] {
  const lines = csv.split(/\r?\n/);
  const ids: string[] = [];
  for (const line of lines) {
    const first = line.split(',')[0]?.trim();
    if (!first || first === 'Video ID') continue;
    if (/^[A-Za-z0-9_-]{11}$/.test(first)) {
      ids.push(`https://www.youtube.com/watch?v=${first}`);
    }
  }
  return uniq(ids);
}

function uniq<T>(arr: T[]): T[] {
  return [...new Set(arr)];
}
