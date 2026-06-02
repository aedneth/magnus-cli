import { Command as Commander } from 'commander';
import { COMMANDS, findCommand } from './registry.js';
import type { Command } from './agent/context.js';
import { resolveMode, type GlobalOptions } from './agent/mode.js';
import { Logger } from './util/logger.js';
import { loadConfig, loadSecrets } from './config/store.js';
import { makeEnvelope } from './agent/json.js';
import { ExitCode, MagnusError } from './agent/exit.js';
import { VERSION } from './version.js';

function addGlobalOptions(c: Commander): Commander {
  return c
    .option('--json', 'Emit a machine-readable JSON envelope on stdout')
    .option('-y, --yes', 'Skip all prompts (assume yes / safe defaults)')
    .option('-q, --quiet', 'Suppress non-essential logging')
    .option('--verbose', 'Verbose/debug logging')
    .option('--no-color', 'Disable ANSI color')
    .option('--dry-run', 'Plan actions without executing')
    .option('--config <dir>', 'Use an alternate config directory');
}

function usageFor(cmd: Command): string {
  // Positionals are declared optional to Commander so our handlers own
  // validation and return deterministic exit codes (e.g. Usage=2) with a JSON
  // envelope, instead of Commander aborting with its generic exit 1.
  const positional = cmd.args
    .map((a) => `[${a.variadic ? `${a.name}...` : a.name}]`)
    .join(' ');
  return positional ? `${cmd.name} ${positional}` : cmd.name;
}

function toGlobalOptions(raw: Record<string, unknown>): GlobalOptions {
  return {
    json: Boolean(raw.json),
    yes: Boolean(raw.yes),
    quiet: Boolean(raw.quiet),
    verbose: Boolean(raw.verbose),
    color: raw.color !== false,
    dryRun: Boolean(raw.dryRun),
    configDir: raw.config as string | undefined,
  };
}

// process.exit() tears down the process before stdout drains on some platforms
// (macOS + Node 20 in particular). Setting process.exitCode and returning lets
// the event loop flush the pipe buffer before the process terminates naturally.
async function execute(
  cmd: Command,
  positionals: string[],
  rawOpts: Record<string, unknown>,
): Promise<void> {
  const globals = toGlobalOptions(rawOpts);
  const mode = resolveMode(globals);
  const log = new Logger(mode);
  const start = Date.now();

  loadSecrets(globals.configDir);
  const config = loadConfig(globals.configDir);

  try {
    const result = await cmd.run({ mode, log, config, args: positionals, opts: rawOpts });
    const exitCode = result.exitCode ?? ExitCode.Success;
    if (mode.json) {
      const ok = exitCode === ExitCode.Success || exitCode === ExitCode.Empty;
      process.stdout.write(
        JSON.stringify(
          makeEnvelope({
            command: cmd.name,
            ok,
            data: result.data,
            error: null,
            magnusVersion: VERSION,
            durationMs: Date.now() - start,
          }),
        ) + '\n',
      );
    } else if (result.human) {
      process.stdout.write(result.human + '\n');
    }
    process.exitCode = exitCode;
  } catch (err) {
    const e = err instanceof MagnusError ? err : new MagnusError((err as Error).message);
    if (mode.json) {
      process.stdout.write(
        JSON.stringify(
          makeEnvelope({
            command: cmd.name,
            ok: false,
            data: null,
            error: { code: e.errorCode, message: e.message, hint: e.hint },
            magnusVersion: VERSION,
            durationMs: Date.now() - start,
          }),
        ) + '\n',
      );
    } else {
      log.error(e.message);
      if (e.hint) log.info(e.hint);
    }
    process.exitCode = e.code;
  }
}

/**
 * If the first token is not a known command (and not a flag), assume the bare
 * `magnus <url>` form and route to the default `download` command.
 */
function injectDefaultCommand(argv: string[]): string[] {
  if (argv.length < 2) return argv;
  const rest = argv.slice(2);
  const firstNonFlag = rest.find((a) => !a.startsWith('-'));
  if (!firstNonFlag) return argv;
  if (findCommand(firstNonFlag)) return argv;
  return [argv[0] as string, argv[1] as string, 'download', ...rest];
}

export async function main(argv = process.argv): Promise<void> {
  const program = addGlobalOptions(new Commander())
    .name('magnus')
    .description('Universal yt-dlp media downloader + Apify social-capture pipeline.')
    .version(VERSION, '-V, --version')
    .showHelpAfterError();

  for (const cmd of COMMANDS) {
    const sub = addGlobalOptions(program.command(usageFor(cmd)));
    sub.summary(cmd.summary);
    if (cmd.description) sub.description(cmd.description);
    for (const f of cmd.flags) sub.option(f.flags, f.description);
    for (const ex of cmd.examples ?? []) sub.addHelpText('after', `\n  $ ${ex}`);
    sub.action(async (...params: unknown[]) => {
      const command = params.pop() as Commander;
      params.pop(); // local options object (merged below via optsWithGlobals)
      const positionals = params
        .flat()
        .filter((p) => p !== undefined && p !== null)
        .map(String);
      await execute(cmd, positionals, command.optsWithGlobals());
    });
  }

  await program.parseAsync(injectDefaultCommand(argv));
}

main().catch((err) => {
  process.stderr.write(`fatal: ${(err as Error).message}\n`);
  process.exitCode = ExitCode.Error;
});
