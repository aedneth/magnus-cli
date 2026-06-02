import type { CommandContext } from '../../agent/context.js';
import { ExitCode, MagnusError } from '../../agent/exit.js';
import { resolvePath } from '../../config/paths.js';

export interface CaptureSummary {
  platform: string;
  enqueued: number;
  processed: number;
  failed: number;
  spentUsd: number;
  collisions: number;
}

/** Resolve the CKIS vault root from flag → config → env, or fail with E_NO_VAULT. */
export function resolveVault(ctx: CommandContext): string {
  const vault =
    (ctx.opts.vault as string | undefined) ??
    ctx.config.capture.vaultPath ??
    process.env.CKIS_VAULT;
  if (!vault) {
    throw new MagnusError('No vault path configured.', {
      code: ExitCode.Config,
      errorCode: 'E_NO_VAULT',
      hint: 'Set it with: magnus config set capture.vaultPath "~/Documents/Second Brain"',
    });
  }
  return resolvePath(vault);
}

export function getOrCreate<K, V>(map: Map<K, V>, key: K, factory: () => V): V {
  let v = map.get(key);
  if (v === undefined) {
    v = factory();
    map.set(key, v);
  }
  return v;
}
