/**
 * VTT → deduped plain text. Pure-TS replacement for the Python `webvtt-py`
 * helper in the master plan: strip cue timing/headers, collapse whitespace, and
 * drop consecutive duplicate lines (YouTube auto-subs repeat heavily).
 */

const TIMING_RE = /\d{2}:\d{2}:\d{2}\.\d{3}\s*-->/;
const TAG_RE = /<[^>]+>/g;

export function vttToText(vtt: string): string {
  const lines = vtt.split(/\r?\n/);
  const seen = new Set<string>();
  const out: string[] = [];

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line === 'WEBVTT') continue;
    if (line.startsWith('NOTE') || line.startsWith('STYLE') || line.startsWith('Kind:')) continue;
    if (line.startsWith('Language:')) continue;
    if (TIMING_RE.test(line)) continue;
    // Standalone cue numbers
    if (/^\d+$/.test(line)) continue;

    const text = line.replace(TAG_RE, '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    out.push(text);
  }

  return out.join(' ');
}
