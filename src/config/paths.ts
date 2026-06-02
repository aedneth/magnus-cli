import envPaths from 'env-paths';
import { homedir } from 'node:os';
import { join, isAbsolute } from 'node:path';

const paths = envPaths('magnus', { suffix: '' });

/** Config directory (e.g. ~/.config/magnus). Overridable via flag/env. */
export function configDir(override?: string): string {
  return override ?? process.env.MAGNUS_CONFIG_DIR ?? paths.config;
}

/** Data directory for the SQLite DB (queues, ledger, history). */
export function dataDir(): string {
  return process.env.MAGNUS_DATA_DIR ?? paths.data;
}

export function configFile(override?: string): string {
  return join(configDir(override), 'config.json');
}

export function envFile(override?: string): string {
  return join(configDir(override), '.env');
}

export function dbFile(): string {
  return join(dataDir(), 'magnus.db');
}

/** Expand a leading `~` to the user's home directory. */
export function expandHome(p: string): string {
  if (p === '~') return homedir();
  if (p.startsWith('~/') || p.startsWith('~\\')) return join(homedir(), p.slice(2));
  return p;
}

/** Resolve a possibly-`~`/relative path to an absolute one. */
export function resolvePath(p: string): string {
  const expanded = expandHome(p);
  return isAbsolute(expanded) ? expanded : join(process.cwd(), expanded);
}
