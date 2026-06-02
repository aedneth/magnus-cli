import { z } from 'zod';
import type { Command, CommandContext, CommandResult } from '../agent/context.js';
import { loadConfig, saveConfig, setSecret } from '../config/store.js';
import { configDir } from '../config/paths.js';
import { appConfigSchema } from '../config/schema.js';
import { MagnusError, ExitCode } from '../agent/exit.js';

/** Get/set a value by dotted path, e.g. capture.budgetHardCapUsd. */
function getPath(obj: Record<string, unknown>, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, k) => (acc as Record<string, unknown>)?.[k], obj);
}

function setPath(obj: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    const k = keys[i]!;
    if (typeof cur[k] !== 'object' || cur[k] === null) cur[k] = {};
    cur = cur[k] as Record<string, unknown>;
  }
  cur[keys[keys.length - 1]!] = value;
}

/** Coerce a CLI string to boolean/number where it round-trips cleanly. */
function coerce(value: string): unknown {
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === 'null') return null;
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return value;
}

async function runConfig(ctx: CommandContext): Promise<CommandResult> {
  const [sub, key, value] = ctx.args;
  const override = ctx.mode && (ctx.opts.configDir as string | undefined);

  switch (sub) {
    case undefined:
    case 'list': {
      const cfg = loadConfig(override);
      ctx.log.info(JSON.stringify(cfg, null, 2));
      return { data: cfg, human: JSON.stringify(cfg, null, 2) };
    }
    case 'path': {
      const dir = configDir(override);
      return { data: { configDir: dir }, human: dir };
    }
    case 'get': {
      if (!key) throw usage('config get <key>');
      const cfg = loadConfig(override) as unknown as Record<string, unknown>;
      const v = getPath(cfg, key);
      return { data: { key, value: v ?? null }, human: v === undefined ? '' : String(v) };
    }
    case 'set': {
      if (!key || value === undefined) throw usage('config set <key> <value>');
      const raw = loadConfig(override) as unknown as Record<string, unknown>;
      setPath(raw, key, coerce(value));
      const parsed = appConfigSchema.parse(raw);
      saveConfig(parsed, override);
      return { data: { key, value: getPath(parsed as unknown as Record<string, unknown>, key) }, human: `set ${key}` };
    }
    case 'set-secret': {
      if (!key || value === undefined) throw usage('config set-secret <KEY> <value>');
      setSecret(key, value, override);
      return { data: { key, set: true }, human: `stored ${key} (chmod 600)` };
    }
    default:
      throw usage(`unknown subcommand "${sub}"`);
  }
}

function usage(msg: string): MagnusError {
  return new MagnusError(`Invalid usage: ${msg}`, {
    code: ExitCode.Usage,
    errorCode: 'E_CONFIG_USAGE',
    hint: 'Subcommands: list | path | get <key> | set <key> <value> | set-secret <KEY> <value>',
  });
}

export const configCommand: Command = {
  name: 'config',
  summary: 'Manage configuration (get/set/list/path) and secrets',
  description: 'Reads/writes ~/.config/magnus/config.json. set-secret writes ~/.config/magnus/.env at mode 0600. Secret values are never printed.',
  args: [
    { name: 'subcommand', description: 'list | path | get | set | set-secret', required: false },
    { name: 'key', description: 'Dotted config key (e.g. capture.budgetHardCapUsd)', required: false },
    { name: 'value', description: 'Value to set', required: false },
  ],
  flags: [],
  exitCodes: ['Success', 'Usage', 'Error'],
  examples: ['magnus config list', 'magnus config set capture.budgetHardCapUsd 50', 'magnus config set-secret APIFY_TOKEN apify_api_…'],
  inputSchema: z.object({
    subcommand: z.enum(['list', 'path', 'get', 'set', 'set-secret']).optional(),
    key: z.string().optional(),
    value: z.string().optional(),
  }),
  run: runConfig,
};
