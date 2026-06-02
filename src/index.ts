/**
 * Programmatic library entry point. Lets other tools embed magnus's pure logic
 * without spawning the CLI.
 */
export { detectPlatform, type Platform, type Mode, type PlatformMatch } from './core/platform.js';
export { buildAudioArgs, buildVideoArgs } from './core/flags.js';
export { resolveOutputTemplate } from './core/output-map.js';
export { planDownload, type DownloadPlan, type DownloadOptions } from './core/ytdlp.js';

export { vttToText } from './capture/vtt.js';
export { renderNote, type CaptureNote } from './capture/render/frontmatter.js';
export { projectCost, assertCanaryAcceptable, type CanaryResult } from './capture/canary.js';
export { assertWithinBudget, shouldAbort, type BudgetState } from './capture/budget.js';
export {
  classifyInstagram,
  parseInstagramList,
  parseTikTokJson,
  parseTikTokText,
  parseTakeoutCsv,
} from './capture/sources.js';

export { buildManifest, type Manifest } from './agent/manifest.js';
export { ExitCode, MagnusError } from './agent/exit.js';
export { makeEnvelope, type Envelope } from './agent/json.js';
export { COMMANDS } from './registry.js';
export { VERSION } from './version.js';
