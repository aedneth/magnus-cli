import { z } from 'zod';

/**
 * Output-folder map. Defaults preserve the exact structure from the original
 * `yt()`/`yts()` bash functions and the project overview.
 */
export const outputsSchema = z.object({
  musicGeneral: z
    .string()
    .default('~/Music/YT Music/General/%(artist,channel,uploader)s/%(title).80s.%(ext)s'),
  musicSoundtrack: z
    .string()
    .default('~/Music/YT Music/Soundtracks/%(title).80s.%(ext)s'),
  videoBase: z.string().default('~/Videos/Social Media'),
});

export const captureSchema = z.object({
  /** CKIS Obsidian vault root; capture writes notes here. */
  vaultPath: z.string().nullable().default(null),
  budgetAbortUsd: z.number().positive().default(40),
  budgetHardCapUsd: z.number().positive().default(50),
  canarySize: z.number().int().positive().default(20),
  igBatch: z.number().int().positive().default(250),
  ttBatch: z.number().int().positive().default(200),
  /** Inbox subdirectory within the vault where `capture --watch` notes land. */
  inboxSubdir: z.string().default('00-inbox'),
  /** PulseAudio monitor source for `capture --watch`. Null → auto-detect via `recmp3 sources`. */
  recmp3Source: z.string().nullable().default(null),
});

export const ytdlpSchema = z.object({
  binPath: z.string().default('yt-dlp'),
  restrictFilenames: z.boolean().default(true),
  noPlaylist: z.boolean().default(true),
});

export const appConfigSchema = z.object({
  schemaVersion: z.literal(1).default(1),
  outputs: outputsSchema.default({}),
  capture: captureSchema.default({}),
  ytdlp: ytdlpSchema.default({}),
});

export type AppConfig = z.infer<typeof appConfigSchema>;
export type Outputs = z.infer<typeof outputsSchema>;
export type CaptureConfig = z.infer<typeof captureSchema>;

/** Secrets loaded from `~/.config/magnus/.env`. Never logged or serialized. */
export const envSecretsSchema = z.object({
  APIFY_TOKEN: z.string().optional(),
});
export type EnvSecrets = z.infer<typeof envSecretsSchema>;

export function defaultConfig(): AppConfig {
  return appConfigSchema.parse({});
}
