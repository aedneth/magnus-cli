import { join } from 'node:path';
import { expandHome } from '../config/paths.js';
import type { AppConfig } from '../config/schema.js';
import type { PlatformMatch, Mode } from './platform.js';

/**
 * Resolve the yt-dlp `-o` output template for a given platform match, using the
 * configurable output-folder map. Mirrors the original bash folder structure:
 *
 *   music.youtube.com  → ~/Music/YT Music/General/<artist>/<title>.<ext>
 *   youtube/...        → ~/Videos/Social Media/<Platform>/<uploader>_<id>.<ext>
 */
export function resolveOutputTemplate(
  match: PlatformMatch,
  config: AppConfig,
  opts: { soundtrack?: boolean; mode?: Mode; outputDirOverride?: string } = {},
): string {
  const mode = opts.mode ?? match.mode;

  if (opts.outputDirOverride) {
    const base = expandHome(opts.outputDirOverride);
    return join(base, '%(uploader)s_%(id)s.%(ext)s');
  }

  if (mode === 'audio') {
    const tpl = opts.soundtrack ? config.outputs.musicSoundtrack : config.outputs.musicGeneral;
    return expandHome(tpl);
  }

  // Video: route by folder under the configurable video base.
  const base = expandHome(config.outputs.videoBase);
  const folder = match.folder === 'musicGeneral' ? 'Other' : match.folder;
  // YouTube groups by uploader (matches original `yt()`); others use id suffix.
  const leaf =
    folder === 'YouTube'
      ? join('%(uploader)s', '%(title).80s.%(ext)s')
      : '%(uploader)s_%(id)s.%(ext)s';
  return join(base, folder, leaf);
}
