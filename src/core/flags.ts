import type { AppConfig } from '../config/schema.js';

/**
 * yt-dlp argument builders. The exact flag sets are carried over verbatim from
 * the original `yt()`/`yts()` bash functions and are snapshot-tested in
 * test/flags.test.ts.
 *
 *   Audio: -x --audio-format mp3 --embed-metadata --embed-thumbnail
 *          --restrict-filenames --no-playlist -o <template>
 *   Video: -f "bv*+ba/b" --restrict-filenames --no-playlist -o <template>
 */

function commonTail(config: AppConfig): string[] {
  const args: string[] = [];
  if (config.ytdlp.restrictFilenames) args.push('--restrict-filenames');
  if (config.ytdlp.noPlaylist) args.push('--no-playlist');
  return args;
}

export function buildAudioArgs(
  url: string,
  outputTemplate: string,
  config: AppConfig,
): string[] {
  return [
    '-x',
    '--audio-format',
    'mp3',
    '--embed-metadata',
    '--embed-thumbnail',
    ...commonTail(config),
    '-o',
    outputTemplate,
    url,
  ];
}

export function buildVideoArgs(
  url: string,
  outputTemplate: string,
  config: AppConfig,
): string[] {
  return ['-f', 'bv*+ba/b', ...commonTail(config), '-o', outputTemplate, url];
}
