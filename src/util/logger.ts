import pc from 'picocolors';
import { redactString } from './redact.js';
import type { RuntimeMode } from '../agent/mode.js';

/**
 * Logger. All human-facing output goes to STDERR so that STDOUT stays clean for
 * `--json` envelopes and piping. Respects quiet/verbose/color from RuntimeMode.
 */
export class Logger {
  constructor(private mode: RuntimeMode) {}

  private write(line: string): void {
    process.stderr.write(redactString(line) + '\n');
  }

  info(msg: string): void {
    if (this.mode.quiet) return;
    this.write(this.mode.color ? pc.cyan(msg) : msg);
  }

  success(msg: string): void {
    if (this.mode.quiet) return;
    this.write(this.mode.color ? pc.green(msg) : msg);
  }

  warn(msg: string): void {
    this.write(this.mode.color ? pc.yellow(`! ${msg}`) : `! ${msg}`);
  }

  error(msg: string): void {
    this.write(this.mode.color ? pc.red(`error: ${msg}`) : `error: ${msg}`);
  }

  debug(msg: string): void {
    if (!this.mode.verbose) return;
    this.write(this.mode.color ? pc.dim(msg) : msg);
  }
}
