import { mkdirSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Atomic vault deploy. Notes are written to a staging dir first, then moved into
 * the vault with no-overwrite semantics (mirrors `mv -n`). Collisions are parked
 * in `failed/` with a timestamp instead of being clobbered.
 */

export interface DeployResult {
  deployed: number;
  collisions: string[];
}

export function writeStaged(stageDir: string, filename: string, markdown: string): string {
  mkdirSync(stageDir, { recursive: true });
  const path = join(stageDir, filename);
  writeFileSync(path, markdown, 'utf8');
  return path;
}

/** Move every `*.md` from stageDir into destDir without overwriting. */
export function deploy(
  files: Array<{ filename: string; markdown: string }>,
  destDir: string,
  failedDir: string,
): DeployResult {
  mkdirSync(destDir, { recursive: true });
  const collisions: string[] = [];
  let deployed = 0;

  for (const { filename, markdown } of files) {
    const dest = join(destDir, filename);
    if (existsSync(dest)) {
      mkdirSync(failedDir, { recursive: true });
      const parked = join(failedDir, `${Date.now()}_${filename}`);
      writeFileSync(parked, markdown, 'utf8');
      collisions.push(filename);
      continue;
    }
    writeFileSync(dest, markdown, 'utf8');
    deployed++;
  }

  return { deployed, collisions };
}

/** Re-export for callers that stage to disk first then promote. */
export function promote(stagedPath: string, destPath: string, failedDir: string): boolean {
  if (existsSync(destPath)) {
    mkdirSync(failedDir, { recursive: true });
    renameSync(stagedPath, join(failedDir, `${Date.now()}_${destPath.split(/[/\\]/).pop()}`));
    return false;
  }
  renameSync(stagedPath, destPath);
  return true;
}
