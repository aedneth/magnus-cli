import { execa } from 'execa';
import { detectPlatform, type Mode } from './platform.js';
import { resolveOutputTemplate } from './output-map.js';
import { buildAudioArgs, buildVideoArgs } from './flags.js';
import type { AppConfig } from '../config/schema.js';
import { MagnusError, ExitCode } from '../agent/exit.js';

export interface DownloadPlan {
  url: string;
  platform: string;
  mode: Mode;
  bin: string;
  args: string[];
  outputTemplate: string;
}

export interface DownloadOptions {
  forceMode?: Mode;
  soundtrack?: boolean;
  outputDir?: string;
  format?: string;
}

/** Build the full yt-dlp invocation for a URL without running it (dry-run safe). */
export function planDownload(
  url: string,
  config: AppConfig,
  opts: DownloadOptions = {},
): DownloadPlan {
  const match = detectPlatform(url);
  const mode: Mode = opts.forceMode ?? match.mode;
  const outputTemplate = resolveOutputTemplate(match, config, {
    soundtrack: opts.soundtrack,
    mode,
    outputDirOverride: opts.outputDir,
  });
  const args =
    mode === 'audio'
      ? buildAudioArgs(url, outputTemplate, config)
      : buildVideoArgs(url, outputTemplate, config);
  if (opts.format && mode === 'video') {
    // Replace the default format selector with the user's.
    const i = args.indexOf('-f');
    if (i !== -1) args[i + 1] = opts.format;
  }
  return {
    url,
    platform: match.platform,
    mode,
    bin: config.ytdlp.binPath,
    args,
    outputTemplate,
  };
}

/** Execute a download plan via yt-dlp, streaming progress to stderr. */
export async function runDownload(
  plan: DownloadPlan,
  opts: { quiet?: boolean } = {},
): Promise<{ exitCode: number }> {
  try {
    const child = execa(plan.bin, plan.args, {
      stdout: opts.quiet ? 'ignore' : 'inherit',
      stderr: 'inherit',
      reject: false,
    });
    const result = await child;
    if (result.exitCode !== 0) {
      throw new MagnusError(`yt-dlp exited with code ${result.exitCode}`, {
        code: ExitCode.Network,
        errorCode: 'E_DOWNLOAD',
        hint: 'Run `magnus doctor` to verify yt-dlp/ffmpeg, and check the URL.',
      });
    }
    return { exitCode: 0 };
  } catch (err) {
    if (err instanceof MagnusError) throw err;
    const e = err as NodeJS.ErrnoException;
    if (e.code === 'ENOENT') {
      throw new MagnusError(`yt-dlp not found (${plan.bin})`, {
        code: ExitCode.MissingDependency,
        errorCode: 'E_NO_YTDLP',
        hint: 'Install yt-dlp and ensure it is on PATH, then run `magnus doctor`.',
      });
    }
    throw new MagnusError(`download failed: ${e.message}`, {
      code: ExitCode.Network,
      errorCode: 'E_DOWNLOAD',
    });
  }
}
