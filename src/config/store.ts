import { mkdirSync, readFileSync, writeFileSync, existsSync, chmodSync } from 'node:fs';
import { configDir, configFile, envFile } from './paths.js';
import { appConfigSchema, envSecretsSchema, type AppConfig, type EnvSecrets } from './schema.js';

/** Load config.json, applying schema defaults for anything missing. */
export function loadConfig(override?: string): AppConfig {
  const file = configFile(override);
  if (!existsSync(file)) return appConfigSchema.parse({});
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    return appConfigSchema.parse(raw);
  } catch {
    // Corrupt config should not brick the CLI; fall back to defaults.
    return appConfigSchema.parse({});
  }
}

export function saveConfig(config: AppConfig, override?: string): void {
  const dir = configDir(override);
  mkdirSync(dir, { recursive: true });
  writeFileSync(configFile(override), JSON.stringify(config, null, 2) + '\n', 'utf8');
}

/** Minimal `.env` parser (KEY=VALUE, `#` comments, optional quotes). */
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

/**
 * Load secrets from `~/.config/magnus/.env` and merge into process.env (without
 * overwriting variables already present in the environment).
 */
export function loadSecrets(override?: string): EnvSecrets {
  const file = envFile(override);
  if (existsSync(file)) {
    const parsed = parseEnv(readFileSync(file, 'utf8'));
    for (const [k, v] of Object.entries(parsed)) {
      if (process.env[k] === undefined) process.env[k] = v;
    }
  }
  return envSecretsSchema.parse({ APIFY_TOKEN: process.env.APIFY_TOKEN });
}

/** Write/replace a single secret in the `.env` file, enforcing mode 0600. */
export function setSecret(key: string, value: string, override?: string): void {
  const dir = configDir(override);
  mkdirSync(dir, { recursive: true });
  const file = envFile(override);
  const existing = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {};
  existing[key] = value;
  const body =
    Object.entries(existing)
      .map(([k, v]) => `${k}=${v}`)
      .join('\n') + '\n';
  writeFileSync(file, body, { encoding: 'utf8', mode: 0o600 });
  try {
    chmodSync(file, 0o600);
  } catch {
    // Best-effort on platforms without POSIX modes (Windows).
  }
}
